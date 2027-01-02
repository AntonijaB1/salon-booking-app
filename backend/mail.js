const nodemailer = require('nodemailer');

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: true,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

module.exports = (to, name, startsAt) => {
  const when = startsAt.toLocaleString('hr-HR', {
    timeZone: 'Europe/Sarajevo', dateStyle: 'long', timeStyle: 'short',
  });
  return transport.sendMail({
    from: `"La Bella Hair Salon" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Termin je potvrđen',
    text: `Pozdrav ${name},\n\nVaš termin ${when} je potvrđen.\n\nLa Bella Hair Salon`,
  });
};