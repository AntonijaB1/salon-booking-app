require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const { freeSlots, toTime, dayOfWeek } = require('./slots');

const app = express();
app.use(express.json()); // čita podatke koje klijent pošalje

const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // za razvoj
});

const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
const isId = id => /^\d+$/.test(id);
const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

async function getService(id) {
  const r = await db.query('select duration_min from services where id = $1 and active', [id]);
  return r.rows[0];
}

async function getFreeSlots(date, duration) {
  // sadašnje vrijeme kod nas, npr. "2026-12-30 10:15:00"
  const now = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Sarajevo' });
  const today = now.slice(0, 10);
  if (date < today) return []; // prošli datum

  const day = await db.query('select * from working_hours where day_of_week = $1', [dayOfWeek(date)]);
  const hours = day.rows[0];
  if (!hours || hours.is_closed) return [];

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

  let slots = freeSlots(toMin(hours.opens_at), toMin(hours.closes_at), duration, taken.rows);
  if (date === today) slots = slots.filter(m => m > toMin(now.slice(11))); // prošli sati
  return slots.map(toTime);
}

app.get('/api/services', async (req, res) => {
  const r = await db.query('select id, name, duration_min, price_km from services where active order by id');
  res.json(r.rows);
});

app.get('/api/working-hours', async (req, res) => {
  const r = await db.query('select * from working_hours order by day_of_week');
  res.json(r.rows);
});

app.get('/api/availability', async (req, res) => {
  const { date, serviceId } = req.query;
  if (!isDate(date) || !isId(serviceId)) return res.status(400).json({ error: 'Neispravan datum ili usluga' });

  const service = await getService(serviceId);
  if (!service) return res.status(404).json({ error: 'Nema te usluge' });

  res.json(await getFreeSlots(date, service.duration_min));
});

app.post('/api/appointments', async (req, res) => {
  const { name, email, serviceId, date, time, note } = req.body || {};
  const fail = error => res.status(400).json({ error });

  // provjere
  if (typeof name !== 'string' || !name.trim() || name.length > 100) return fail('Upišite ime i prezime');
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || email.length > 255) return fail('Upišite ispravan mail');
  if (!isId(serviceId)) return fail('Odaberite uslugu');
  if (!isDate(date)) return fail('Odaberite datum');
  if (note && (typeof note !== 'string' || note.length > 500)) return fail('Napomena je predugačka');

  const service = await getService(serviceId);
  if (!service) return fail('Nema te usluge');

  const slots = await getFreeSlots(date, service.duration_min);
  if (!slots.includes(time)) return fail('Termin nije slobodan');

  await db.query(
    `insert into appointments (service_id, client_name, client_email, note, starts_at, ends_at)
     values ($1, $2, $3, $4,
       $5::timestamp at time zone 'Europe/Sarajevo',
       $5::timestamp at time zone 'Europe/Sarajevo' + $6::int * interval '1 minute')`,
    [serviceId, name.trim(), email, note || null, `${date} ${time}`, service.duration_min]
  );
  res.status(201).json({ message: 'Zahtjev je poslan i čeka potvrdu' });
});

require('./admin')(app, db);

app.listen(3000, () => console.log('Server radi na http://localhost:3000'));