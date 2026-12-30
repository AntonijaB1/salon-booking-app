require('dotenv').config();                 // čita .env
const express = require('express');
const { Pool } = require('pg');
const { freeSlots, toTime, dayOfWeek } = require('./slots');

const app = express();

// veza s bazom
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },       // za razvoj
});

// kad netko zatraži /api/services, vrati usluge
app.get('/api/services', async (req, res) => {
  const result = await db.query(
    'select id, name, duration_min, price_km from services where active order by id'
  );
  res.json(result.rows);
});

app.get('/api/working-hours', async (req, res) => {
  const result = await db.query(
    'select day_of_week, opens_at, closes_at, is_closed from working_hours order by day_of_week'
  );
  res.json(result.rows);
});

app.get('/api/availability', async (req, res) => {
  const { date, serviceId } = req.query;          // podaci iz adrese
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d+$/.test(serviceId)) {
    return res.status(400).json({ error: 'Neispravan datum ili usluga' });
  }

  // 1. koliko traje usluga
  const service = await db.query(
    'select duration_min from services where id = $1 and active', [serviceId]
  );
  if (!service.rows[0]) return res.status(404).json({ error: 'Nema te usluge' });

  // 2. radno vrijeme za taj dan
  const day = await db.query(
    'select * from working_hours where day_of_week = $1', [dayOfWeek(date)]
  );
  const hours = day.rows[0];
  if (!hours || hours.is_closed) return res.json([]);

  // 3. zauzeto: potvrđeni termini i pauze, u minutama od ponoći
  const taken = await db.query(
    `select
       (extract(epoch from (starts_at at time zone 'Europe/Sarajevo') - $1::date::timestamp) / 60)::int as "start",
       (extract(epoch from (ends_at at time zone 'Europe/Sarajevo') - $1::date::timestamp) / 60)::int as "end"
     from (
       select starts_at, ends_at from appointments where status = 'confirmed'
       union all
       select starts_at, ends_at from blocked_times
     ) busy
     where starts_at < ($1::date + 1)::timestamp at time zone 'Europe/Sarajevo'
       and ends_at > $1::date::timestamp at time zone 'Europe/Sarajevo'`,
    [date]
  );

  // 4. izračunaj slobodne termine
  const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const slots = freeSlots(
    toMin(hours.opens_at), toMin(hours.closes_at),
    service.rows[0].duration_min, taken.rows
  );
  res.json(slots.map(toTime));
});

app.listen(3000, () => console.log('Server radi na http://localhost:3000'));