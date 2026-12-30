function freeSlots(opens, closes, duration, taken) {
  const slots = [];

  // svakih 30 min, dok termin stane do zatvaranja
  for (let start = opens; start + duration <= closes; start += 30) {
    const end = start + duration;

    // preklapa li se s nekim zauzetim?
    const overlaps = taken.some(t => start < t.end && end > t.start);

    if (!overlaps) slots.push(start);
  }
  return slots;
}

// pretvara 570 u "9:30"
const toTime = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

// vraća dan u tjednu: 1 = ponedjeljak, 7 = nedjelja
function dayOfWeek(date) {
  const day = new Date(date + 'T00:00:00Z').getUTCDay();
  return day || 7;
}

module.exports = { freeSlots, toTime, dayOfWeek };

