import { useEffect, useState } from 'react';
import { getAvailableTimes } from '../../services/courtApi';
import { formatDate, isMaintenance, today } from '../../utils';

export function CourtAvailability({ court }) {
  const [date, setDate] = useState('');
  const [result, setResult] = useState(null);
  const key = court.id + ':' + date;
  const closed = Boolean(date) && isMaintenance(court, date);

  useEffect(() => {
    if (!date || closed) {
      setResult(null);
      return;
    }
    let active = true;
    getAvailableTimes(court.id, date)
      .then(({ slots }) => {
        if (active) setResult({ key, slots });
      })
      .catch(() => {
        if (active) setResult({ key, error: 'Không tải được lịch sân.' });
      });
    return () => { active = false; };
  }, [court.id, date, key, closed]);

  return (
    <section aria-label={'Giờ trống của ' + court.name}>
      <label>
        Chọn ngày xem giờ trống
        <input type="date" min={today()} value={date}
          onChange={(event) => setDate(event.target.value)} />
      </label>
      <div aria-live="polite">
        {!date ? null : closed ? (
          <p>
            Sân bảo trì trong ngày đã chọn.
            {court.maintenance?.reason && <span> Lý do: {court.maintenance.reason}</span>}
            {court.maintenance?.endDate && (
              <span> · Dự kiến hoàn thành: {formatDate(court.maintenance.endDate)}</span>
            )}
          </p>
        ) :
          result?.key !== key ? 'Đang tải lịch sân…' :
          result.error || (result.slots?.length ? (
            <ul>
              {result.slots.map((slot) => (
                <li key={slot.start_time}>
                  {slot.start_time} – {slot.end_time}: {slot.available ? 'Còn trống' : slot.reason || 'Không khả dụng'}
                </li>
              ))}
            </ul>
          ) : 'Không có khung giờ cho ngày này.')}
      </div>
    </section>
  );
}
