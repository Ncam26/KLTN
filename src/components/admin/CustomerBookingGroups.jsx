import { useState } from 'react';
import './CustomerBookingGroups.css';

const normalize = (value) =>
  String(value ?? '')
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .trim();

export function CustomerBookingGroups({ bookings, renderBooking }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('pending');
  const groups = new Map();
  const query = normalize(search);
  for (const booking of bookings) {
    const user = booking.user ?? {};
    const id = booking.user_id ?? user.id;
    const key = id ?? 'unknown-' + booking.id;
    if (
      ![user.name, user.email, user.phone, id == null ? '' : '#' + id].some((value) =>
        normalize(value).includes(query),
      )
    )
      continue;
    if (!groups.has(key)) groups.set(key, { key, id, user, rows: [], pending: 0 });
    const group = groups.get(key);
    group.rows.push(booking);
    if (booking.status === 'pending') group.pending++;
  }
  const ordered = [...groups.values()].sort(
    (a, b) =>
      (sort === 'pending' ? b.pending - a.pending : 0) ||
      (a.user.name ?? '').localeCompare(b.user.name ?? '', 'vi') ||
      String(a.key).localeCompare(String(b.key)),
  );
  return (
    <section className="customer-booking-groups">
      <div className="customer-booking-tools">
        <label>
          Tìm khách hàng
          <input
            type="search"
            value={search}
            placeholder="Tên, số điện thoại, email hoặc mã khách"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Sắp xếp khách
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="pending">Nhiều phiếu chờ duyệt trước</option>
            <option value="name">Tên khách A–Z</option>
          </select>
        </label>
      </div>
      {bookings.length > 0 && !ordered.length && (
        <p>Không tìm thấy khách phù hợp với bộ lọc.</p>
      )}
      {ordered.map(({ key, id, user, rows, pending }) => (
        <details key={key} name="admin-booking-customer">
          <summary>
            <strong>
              {user.name || 'Chưa rõ tên khách'}
              {id != null && ' · #' + id}
            </strong>
            <small>{user.phone || user.email}</small>
            <span>
              {rows.length} phiếu{pending > 0 && ' · ' + pending + ' chờ duyệt'}
            </span>
          </summary>
          <div className="admin-table booking-table">
            {rows
              .sort(
                (a, b) =>
                  Number(b.status === 'pending') - Number(a.status === 'pending'),
              )
              .map(renderBooking)}
          </div>
        </details>
      ))}
    </section>
  );
}
