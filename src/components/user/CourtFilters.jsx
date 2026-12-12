import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import './CourtFilters.css';
import { getCourts } from '../../services/courtApi';

export function CourtFilters({ onResults }) {
  const [form, setForm] = useState({
    min_price: '',
    max_price: '',
    date: '',
    start_time: '18:00',
    duration: 1,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  async function apply(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onResults(
        await getCourts({
          ...form,
          ...(form.date ? {} : { start_time: '', duration: '' }),
        }),
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="court-filter">
      <summary>
        <SlidersHorizontal size={16} aria-hidden="true" /> Bộ lọc sân{' '}
        <small>Giá thuê · Giờ trống</small>
      </summary>
      <form onSubmit={apply}>
        <div className="court-filter-grid">
          <label>
            Giá từ (đ/giờ)
            <input
              name="min_price"
              type="number"
              min="0"
              placeholder="Thấp nhất"
              value={form.min_price}
              onChange={change}
            />
          </label>
          <label>
            Giá đến (đ/giờ)
            <input
              name="max_price"
              type="number"
              min={form.min_price || 0}
              placeholder="Cao nhất"
              value={form.max_price}
              onChange={change}
            />
          </label>
          <label>
            Ngày chơi
            <input name="date" type="date" value={form.date} onChange={change} />
          </label>
          <label>
            Giờ bắt đầu
            <input
              disabled={!form.date}
              name="start_time"
              type="time"
              value={form.start_time}
              onChange={change}
            />
          </label>
          <label>
            Số giờ
            <input
              disabled={!form.date}
              name="duration"
              type="number"
              min="1"
              max="8"
              value={form.duration}
              onChange={change}
            />
          </label>
        </div>
        <div className="court-filter-footer">
          <small>Chọn ngày để lọc theo giờ trống.</small>
          <button disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Lọc sân'}</button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              onResults(null);
              setForm({
                min_price: '',
                max_price: '',
                date: '',
                start_time: '18:00',
                duration: 1,
              });
              setError('');
            }}
          >
            Bỏ lọc
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
