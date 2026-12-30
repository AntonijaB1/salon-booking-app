require('dotenv').config();                 // čita .env
const express = require('express');
const { Pool } = require('pg');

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

app.listen(3000, () => console.log('Server radi na http://localhost:3000'));