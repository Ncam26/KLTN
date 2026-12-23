import { useEffect, useState } from 'react';
import { requestApi, getCourts } from '../../services/courtApi';

export function CustomerTypeReport() {
  const date = new Date();
  const local = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [form, setForm] = useState({
    start_date: local(new Date(date.getFullYear(), date.getMonth(), 1)),
    end_date: local(date),
    court_id: '',
  });
  const [courts, setCourts] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getCourts()
      .then(setCourts)
      .catch((error) => setError(error.message));
  }, []);
  const columns = [
    ['label', 'Nhóm khách'],
    ['customers', 'Số khách'],
    ['orders', 'Số đơn'],
    ['sessions', 'Số buổi'],
    ['pending', 'Chờ duyệt'],
    ['approved', 'Đã duyệt'],
    ['cancelled', 'Đã hủy'],
    ['hours', 'Giờ đã duyệt'],
    ['discount', 'Giảm giá (đ)'],
    ['paid_for_sessions', 'Đã trả cho lịch chơi (đ)'],
    ['outstanding', 'Chưa thu (đ)'],
    ['cash_received', 'Thu trong kỳ (đ)'],
  ];
  async function load(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResult(
        await requestApi('/admin/reports/customer-types?' + new URLSearchParams(form)),
      );
    } catch (error) {
      setError(error.message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }
  function exportCsv() {
    const csv = [
      columns.map(([, label]) => label),
      ...result.groups.map((group) => columns.map(([key]) => group[key])),
    ]
      .map((row) =>
        row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(','),
      )
      .join('\r\n');
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-loai-khach-${result.period.start_date}-${result.period.end_date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="booking-feature-panel">
      <h2>Chi tiết khách đặt lẻ và khách cố định</h2>
      <form className="booking-feature-fields" onSubmit={load}>
        <label>
          Từ ngày
          <input
            required
            type="date"
            value={form.start_date}
            onChange={(event) => setForm({ ...form, start_date: event.target.value })}
          />
        </label>
        <label>
          Đến ngày
          <input
            required
            type="date"
            min={form.start_date}
            value={form.end_date}
            onChange={(event) => setForm({ ...form, end_date: event.target.value })}
          />
        </label>
        <label>
          Sân
          <select
            value={form.court_id}
            onChange={(event) => setForm({ ...form, court_id: event.target.value })}
          >
            <option value="">Tất cả sân</option>
            {courts.map((court) => (
              <option key={court.id} value={court.id}>
                {court.name}
              </option>
            ))}
          </select>
        </label>
        <button disabled={busy}>{busy ? 'Đang tải…' : 'Xem báo cáo'}</button>
        <button type="button" disabled={!result || busy} onClick={exportCsv}>
          Xuất CSV
        </button>
      </form>
      <p>
        Nhóm khách được xác định theo loại đơn. Một người có thể đặt cả lịch lẻ và lịch
        tháng, nên số khách giữa hai nhóm có thể trùng.
      </p>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p>
            Kỳ báo cáo: {result.period.start_date} → {result.period.end_date}
          </p>
          <div className="booking-feature-table">
            <table>
              <thead>
                <tr>
                  {columns.map(([key, label]) => (
                    <th key={key}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.groups.map((group) => (
                  <tr key={group.type}>
                    {columns.map(([key]) => (
                      <td key={key}>
                        {typeof group[key] === 'number'
                          ? group[key].toLocaleString('vi-VN')
                          : group[key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Các chỉ số lịch chơi tính theo ngày chơi. “Thu trong kỳ” tính theo ngày
            admin xác nhận tiền, chưa trừ hoàn tiền; không tính phiếu cũ thiếu ngày thu.
            Có{' '}
            {result.groups.reduce((sum, row) => sum + row.legacy_paid_without_date, 0)}{' '}
            phiếu đã trả trong kỳ lịch chơi chưa có ngày thu.
          </p>
        </>
      )}
    </section>
  );
}
