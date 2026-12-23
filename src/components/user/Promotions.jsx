import { useEffect, useState } from 'react';
import { requestApi } from '../../services/courtApi';

export function Promotions({ admin = false }) {
  const empty = {
    code: '',
    title: '',
    percent: 10,
    min_amount: 0,
    starts_on: '',
    ends_on: '',
    active: true,
  };
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () =>
    requestApi(admin ? '/admin/promotions' : '/promotions')
      .then(setItems)
      .catch((error) => setMessage(error.message));
  useEffect(() => {
    load();
  }, [admin]);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await requestApi(`/admin/promotions${form.id ? `/${form.id}` : ''}`, {
        method: form.id ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      });
      setForm(empty);
      await load();
      setMessage('Đã lưu khuyến mãi.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="booking-feature-panel">
      <h2>Khuyến mãi</h2>
      <p>
        Mã giảm theo phần trăm, áp dụng trên giá mỗi buổi khi gửi yêu cầu trong thời hạn
        chương trình.
      </p>
      {admin && (
        <form onSubmit={save} className="booking-feature-fields">
          {[
            ['code', 'Mã', 'text'],
            ['title', 'Tên chương trình', 'text'],
            ['percent', 'Giảm (%)', 'number'],
            ['min_amount', 'Tiền tối thiểu mỗi buổi', 'number'],
            ['starts_on', 'Từ ngày', 'date'],
            ['ends_on', 'Đến ngày', 'date'],
          ].map(([key, label, type]) => (
            <label key={key}>
              {label}
              <input
                required
                type={type}
                min={key === 'percent' ? 1 : 0}
                max={key === 'percent' ? 100 : undefined}
                value={form[key]}
                onChange={(event) =>
                  setForm({
                    ...form,
                    [key]:
                      type === 'number'
                        ? Number(event.target.value)
                        : event.target.value,
                  })
                }
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
            />{' '}
            Kích hoạt
          </label>
          <button disabled={busy}>{form.id ? 'Cập nhật' : 'Thêm khuyến mãi'}</button>
          {form.id && (
            <button type="button" onClick={() => setForm(empty)}>
              Hủy sửa
            </button>
          )}
        </form>
      )}
      {message && <p role="status">{message}</p>}
      {!items.length && !message && <p>Chưa có khuyến mãi.</p>}
      <div className="booking-feature-fields">
        {items.map((item) => (
          <article key={item.id}>
            <h3>{item.title}</h3>
            <b>
              {item.code} · giảm {item.percent}%
            </b>
            <p>Tối thiểu {Number(item.min_amount).toLocaleString('vi-VN')}đ/buổi</p>
            <p>
              {item.starts_on} → {item.ends_on}
            </p>
            {admin && (
              <button type="button" onClick={() => setForm(item)}>
                {item.active ? 'Đang bật' : 'Đang tắt'} · Chỉnh sửa
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
