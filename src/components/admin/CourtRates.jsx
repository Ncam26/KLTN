import { useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeCourt, requestApi } from '../../services/courtApi';
import './CourtRates.css';

export function CourtRates({ court, onClose, onSave }) {
  const [base, setBase] = useState(court.price);
  const [bands, setBands] = useState(court.rate_bands || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = court.closingTime;
  const next = bands.at(-1)?.to || court.openingTime;

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await requestApi('/admin/courts/' + court.id + '/rates', {
        method: 'PATCH',
        body: JSON.stringify({ price: base, rate_bands: bands }),
      });
      onSave(normalizeCourt(result.court));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function change(index, key, value) {
    setBands(rows => rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  }

  return createPortal(
    <div className="overlay rate-overlay">
      <form className="rate-form" role="dialog" aria-modal="true" aria-label="Bảng giá sân" onSubmit={save}>
        <h2>Bảng giá · {court.name}</h2>
        <p>{court.openingTime} – {close} · Đơn vị: đồng/giờ. Giá mới chỉ áp dụng khi tạo hoặc đổi lịch.</p>
        <label>Giá cơ bản ngoài các khung dưới đây
          <input type="number" required min="1000" max="10000000" value={base} onChange={e => setBase(e.target.value)} />
        </label>
        {bands.map((band, index) => (
          <div className="rate-row" key={index}>
            {Object.entries({from:'Từ', to:'Đến', weekday:'Thứ 2 – Thứ 6', weekend:'Thứ 7 – Chủ nhật'}).map(([key,label]) => (
              <label key={key}>{label}
                <input required {...(key === 'from' || key === 'to'
                  ? {type:'time', min:court.openingTime, max:close}
                  : {type:'number', min:1000, max:10000000})}
                  value={band[key]} onChange={e => change(index,key,e.target.value)} />
              </label>
            ))}
            <button type="button" disabled={busy} onClick={() => setBands(bands.filter((_,i) => i !== index))}>Xóa</button>
          </div>
        ))}
        <button type="button" disabled={busy || bands.length >= 24}
          onClick={() => setBands([...bands, {from: next < close ? next : '', to: close, weekday:base, weekend:base}])}>
          + Thêm khung giá
        </button>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={onClose}>Hủy</button>
          <button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu bảng giá'}</button>
        </footer>
      </form>
    </div>, document.body
  );
}
