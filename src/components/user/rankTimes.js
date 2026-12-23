const weekday = date => new Date(date.slice(0, 10) + 'T00:00:00Z').getUTCDay();

export function rankTimes(history, courtId, date, duration, slots, now = Date.now()) {
  const counts = new Map();
  for (const booking of history) {
    if (!['completed', 'confirmed'].includes(booking.status)) continue;
    const day = booking.booking_date?.slice(0, 10);
    const start = booking.start_time?.slice(0, 5);
    const end = booking.end_time?.slice(0, 5);
    if (!(Date.parse(day + 'T' + end + ':00+07:00') <= now)) continue;

    const item = counts.get(start) ?? { count: 0, score: 0 };
    item.count++;
    item.score += 1;
    if (String(booking.court_id) === String(courtId)) item.score++;
    if (weekday(day) === weekday(date)) item.score++;
    counts.set(start, item);
  }

  const results = [];
  slots.forEach((slot, index) => {
    const start = slot.start_time;
    const item = counts.get(start);
    if (!item || !(Date.parse(date + 'T' + start.slice(0, 5) + ':00+07:00') > now)) return;
    const block = slots.slice(index, index + duration);
    if (block.length !== duration || !block.every((hour, i) =>
      hour.available && (!i || block[i - 1].end_time === hour.start_time)
    )) return;
    results.push({ ...item, start, end: block.at(-1).end_time });
  });
  return results.sort((a, b) => b.score - a.score || b.count - a.count).slice(0, 3);
}
