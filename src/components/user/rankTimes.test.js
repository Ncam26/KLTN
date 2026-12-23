import test from 'node:test';
import assert from 'node:assert/strict';
import { rankTimes } from './rankTimes.js';

const slots = [17, 18, 19, 20, 21].map(hour => ({
  start_time: hour + ':00',
  end_time: hour + 1 + ':00',
  available: true,
}));
const past = {
  status: 'completed',
  court_id: 2,
  booking_date: '2026-12-14',
  start_time: '18:00:00',
  end_time: '19:00:00',
};
const suggest = (history, duration = 1, list = slots, hour = 15) =>
  rankTimes(history, 2, '2026-12-21', duration, list, Date.parse('2026-12-21T' + hour + ':00:00+07:00'));

test('ignore missing, pending, cancelled or future history', () => {
  assert.deepEqual(suggest([]), []);
  assert.deepEqual(suggest([
    { ...past, status: 'pending' },
    { ...past, status: 'cancelled' },
    { ...past, status: 'confirmed', booking_date: '2026-12-28' },
  ]), []);
});

test('prefer recurring times on the same court and weekday', () => {
  const other = { ...past, start_time: '17:00', court_id: 3, booking_date: '2026-12-15' };
  const result = suggest([other, past, { ...past, status: 'confirmed', booking_date: '2026-12-07' }]);
  assert.equal(result[0].start, '18:00');
  assert.equal(result[0].count, 2);
});

test('require continuous availability and exclude past times', () => {
  assert.equal(suggest([past], 2)[0].end, '20:00');
  assert.deepEqual(suggest([past], 2, slots.map((s, i) => ({ ...s, available: i !== 2 }))), []);
  assert.deepEqual(suggest([past], 2, slots.filter((s, i) => i !== 2)), []);
  assert.deepEqual(suggest([past], 1, slots, 19), []);
});

test('limit results to three distinct hours', () => {
  assert.equal(suggest(slots.map(s => ({ ...past, ...s }))).length, 3);
});
