import './WeeklySchedule.css';

const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export function weeklySlots(days, settings, slots, start, duration) {
  return days.map(day => {
    const option = settings[day];
    const time = option?.time || start || slots[0]?.start_time;
    const index = slots.findIndex(slot => slot.start_time === time);
    const hours = option?.hours || duration;
    return {
      day,
      start_time: time,
      end_time: index >= 0 ? slots[index + hours - 1]?.end_time : null,
    };
  });
}

export function WeeklySchedule({ days, setDays, settings, setSettings, slots, schedule, duration }) {
  function update(day, patch) {
    setSettings(current => ({ ...current, [day]: { ...current[day], ...patch } }));
  }

  return (
    <div className="weekly-plan">
      <p>Chọn giờ riêng cho từng thứ. Lịch lặp trong một tháng từ ngày đã chọn. Bấm xem lịch để kiểm tra tất cả các buổi trước khi gửi.</p>
      {[1,2,3,4,5,6,0].map(day => {
        const row = schedule.find(item => item.day === day);
        const label = dayNames[day];
        const hours = settings[day]?.hours || duration;
        return (
          <div className="weekly-line" key={day}>
            <label>
              <input type="checkbox" checked={!!row}
                onChange={() => setDays(row ? days.filter(d => d !== day) : [...days, day])} />
              {label}
            </label>
            {row && <>
              <select aria-label={'Bắt đầu ' + label} value={row.start_time || ''}
                onChange={e => update(day, {time:e.target.value})}>
                {slots.map(slot => <option key={slot.start_time}>{slot.start_time}</option>)}
              </select>
              <select aria-label={'Thời lượng ' + label} value={hours}
                onChange={e => update(day, {hours:Number(e.target.value),time:row.start_time})}>
                {[1,2,3].map(n => <option key={n} value={n}>{n} giờ</option>)}
              </select>
              <span>{row.end_time ? 'Đến ' + row.end_time : 'Chọn giờ sớm hơn'}</span>
            </>}
          </div>
        );
      })}
      <p>Chỉ giữ sân sau khi quản trị viên duyệt toàn bộ lịch. Nếu một buổi trùng giờ, hệ thống không duyệt riêng các buổi còn lại.</p>
    </div>
  );
}

export function RateSummary({court}) {
  if (!court.rate_bands?.length) return null;
  return (
    <details className="rate-summary">
      <summary>Bảng giá theo giờ · Giá cơ bản {court.price.toLocaleString('vi-VN')}đ/giờ</summary>
      <table>
        <thead><tr><th>Khung giờ</th><th>Thứ 2 – 6</th><th>Thứ 7 & CN</th></tr></thead>
        <tbody>{court.rate_bands.map(b => (
          <tr key={b.from}><td>{b.from} – {b.to}</td>
            <td>{Number(b.weekday).toLocaleString('vi-VN')}đ</td>
            <td>{Number(b.weekend).toLocaleString('vi-VN')}đ</td>
          </tr>
        ))}</tbody>
      </table>
      <p>Ngoài các khung trên, sân áp dụng giá cơ bản. Nếu chơi qua nhiều khung, tiền được tính theo số phút trong từng khung.</p>
    </details>
  );
}
