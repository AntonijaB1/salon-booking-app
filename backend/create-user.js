require('dotenv').config();
const readline = require('readline/promises');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const email = await rl.question('Email: ');
  const password = await rl.question('Lozinka: ');
  rl.close();

  const hash = await bcrypt.hash(password, 10); // lozinka se ne sprema, samo hash
  const db = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await db.query(
    `insert into users (email, password_hash) values ($1, $2)
     on conflict (email) do update set password_hash = excluded.password_hash`,
    [email, hash]
  );
  await db.end();
  console.log('Korisnik spremljen');
}
main();