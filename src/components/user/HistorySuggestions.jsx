import { useEffect, useState } from 'react';
import { getMyBookings } from '../../services/courtApi';
import { rankTimes } from './rankTimes';
import './HistorySuggestions.css';

export function HistorySuggestions({ courtId, date, duration, slots, selected, onSelect }) {
  const [history, setHistory] = useState([]);
  useEffect(() => {
    let active = true;
    getMyBookings()
      .then(rows => {
        if (active && Array.isArray(rows)) setHistory(rows);
      })
      .catch(() => {
        // History is optional: leave the regular time picker available.
      });
    return () => { active = false; };
  }, []);

  const options = rankTimes(history, courtId, date, duration, slots);
  if (!options.length) return null;

  return (
    <section className="history-hours" aria-label="Gợi ý theo lịch sử đặt sân">
      <strong>Giờ bạn thường chơi</strong>
      <p>Dựa trên lịch đặt trước đây, ưu tiên cùng sân và cùng thứ.</p>
      <div>
        {options.map(({ start, end, count }) => (
          <button
            type="button"
            key={start}
            aria-pressed={selected === start}
            onClick={() => onSelect(start)}
          >
            {start} – {end}
            <small>Đã đặt lúc {start} · {count} lần</small>
          </button>
        ))}
      </div>
    </section>
  );
}
