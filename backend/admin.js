const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const sendConfirmation = require('./mail');

module.exports = (app, db) => {
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

  app.post('/api/login', limiter, async (req, res) => {
    const { email, password } = req.body || {};
    const r = await db.query('select * from users where email = $1', [email]);
    const user = r.rows[0];
    const ok = user && typeof password === 'string' &&
      await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Krivi mail ili lozinka' });

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token });
  });

  const auth = (req, res, next) => {
    try {
      const token = (req.headers.authorization || '').replace('Bearer ', '');
      jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      res.status(401).json({ error: 'Potrebna je prijava' });
    }
  };

  app.get('/api/admin/appointments', auth, async (req, res) => {
    const r = await db.query(
      `select a.id, a.client_name, a.client_email, a.note, a.starts_at, a.status, s.name as service
       from appointments a join services s on s.id = a.service_id
       order by a.starts_at`
    );
    res.json(r.rows);
  });

  app.patch('/api/admin/appointments/:id', auth, async (req, res) => {
    const { status } = req.body || {};
    if (!/^\d+$/.test(req.params.id) || !['confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Neispravan zahtjev' });
    }

    try {
      const r = await db.query(
        `update appointments set status = $1
         where id = $2 and status = 'pending'
         returning id, status, client_name, client_email, starts_at`,
        [status, req.params.id]
      );
      const a = r.rows[0];
      if (!a) return res.status(404).json({ error: 'Nema takvog zahtjeva na čekanju' });

      if (a.status === 'confirmed') {
        sendConfirmation(a.client_email, a.client_name, a.starts_at)
          .catch(err => console.error('Mail nije poslan:', err.message));
      }
      res.json({ id: a.id, status: a.status });
    } catch (err) {
      if (err.code === '23P01') {
        return res.status(409).json({ error: 'Termin je već zauzet' });
      }
      throw err;
    }
  });
};