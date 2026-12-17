import { Eye, Lock, Search, Unlock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  changeCustomerStatus,
  getCustomerDetail,
  getCustomers,
} from '../../services/adminApi';
import { formatDate, formatMoney } from '../../utils';

const statusNames = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  in_use: 'Đang sử dụng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

export function AdminCustomers({ showNotice }) {
  const [customers, setCustomers] = useState([]);

  const [search, setSearch] = useState('');

  const [status, setStatus] = useState('');

  const [detail, setDetail] = useState(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => {
      loadCustomers();
    }, 300);

    return () => clearTimeout(timeout);
  }, [search, status]);

  async function loadCustomers() {
    try {
      setLoading(true);

      const data = await getCustomers(search, status);

      setCustomers(data);
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function openDetail(customer) {
    try {
      const data = await getCustomerDetail(customer.id);

      setDetail(data);
    } catch (error) {
      showNotice(error.message);
    }
  }

  async function toggleStatus(customer) {
    const nextStatus = customer.status === 'blocked' ? 'active' : 'blocked';

    const message =
      nextStatus === 'blocked'
        ? `Khóa tài khoản ${customer.name}?`
        : `Mở lại tài khoản ${customer.name}?`;

    if (!window.confirm(message)) {
      return;
    }

    try {
      const data = await changeCustomerStatus(customer.id, nextStatus);

      showNotice(data.message);
      await loadCustomers();

      if (detail?.customer?.id === customer.id) {
        await openDetail(data.customer);
      }
    } catch (error) {
      showNotice(error.message);
    }
  }

  return (
    <section>
      <div className="admin-heading">
        <div>
          <p className="eyebrow green">QUẢN LÝ KHÁCH HÀNG</p>

          <h2>Danh sách khách hàng</h2>
        </div>
      </div>

      <div className="customer-toolbar">
        <label>
          <Search size={17} />

          <input
            value={search}
            placeholder="Tìm tên, email hoặc số điện thoại"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Tất cả trạng thái</option>

          <option value="active">Đang hoạt động</option>

          <option value="blocked">Đã khóa</option>
        </select>
      </div>

      {loading && <p className="admin-loading">Đang tải khách hàng...</p>}

      <div className="customer-table">
        <div className="customer-table-head">
          <span>Khách hàng</span>
          <span>Lượt đặt</span>
          <span>Đã thanh toán</span>
          <span>Trạng thái</span>
          <span>Thao tác</span>
        </div>

        {customers.map((customer) => (
          <article key={customer.id}>
            <div>
              <b>{customer.name}</b>
              <p>{customer.email}</p>
              <small>{customer.phone || 'Chưa có số điện thoại'}</small>
            </div>

            <span>{customer.bookings_count}</span>

            <strong>{formatMoney(customer.paid_total)}</strong>

            <span
              className={
                customer.status === 'blocked' ? 'customer-blocked' : 'customer-active'
              }
            >
              {customer.status === 'blocked' ? 'Đã khóa' : 'Hoạt động'}
            </span>

            <div className="customer-actions">
              <button type="button" onClick={() => openDetail(customer)}>
                <Eye size={15} />
                Chi tiết
              </button>

              <button
                type="button"
                className={
                  customer.status === 'blocked' ? 'unlock-button' : 'lock-button'
                }
                onClick={() => toggleStatus(customer)}
              >
                {customer.status === 'blocked' ? (
                  <Unlock size={15} />
                ) : (
                  <Lock size={15} />
                )}

                {customer.status === 'blocked' ? 'Mở khóa' : 'Khóa'}
              </button>
            </div>
          </article>
        ))}

        {!loading && customers.length === 0 && (
          <div className="admin-empty">Không tìm thấy khách hàng.</div>
        )}
      </div>

      {detail && (
        <div className="overlay" onClick={() => setDetail(null)}>
          <section
            className="customer-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="close" onClick={() => setDetail(null)}>
              <X size={18} />
            </button>

            <p className="eyebrow green">CHI TIẾT KHÁCH HÀNG</p>

            <h2>{detail.customer.name}</h2>

            <p>
              {detail.customer.email}
              {' · '}
              {detail.customer.phone}
            </p>

            <div className="customer-summary">
              <span>
                Tổng lượt đặt
                <b>{detail.summary.total_bookings}</b>
              </span>

              <span>
                Hoàn thành
                <b>{detail.summary.completed_bookings}</b>
              </span>

              <span>
                Đã hủy
                <b>{detail.summary.cancelled_bookings}</b>
              </span>

              <span>
                Đã thanh toán
                <b>{formatMoney(detail.summary.paid_total)}</b>
              </span>
            </div>

            <h3>Lịch sử đặt sân</h3>

            <div className="customer-bookings">
              {detail.bookings.map((booking) => (
                <article key={booking.id}>
                  <div>
                    <b>
                      {booking.court?.code ? `${booking.court.code} - ` : ''}
                      {booking.court?.name}
                    </b>

                    <p>
                      {formatDate(String(booking.booking_date).slice(0, 10))}
                      {' · '}
                      {String(booking.start_time).slice(0, 5)}
                      {' – '}
                      {String(booking.end_time).slice(0, 5)}
                    </p>
                  </div>

                  <span className={`booking-status ${booking.status}`}>
                    {statusNames[booking.status]}
                  </span>
                </article>
              ))}

              {detail.bookings.length === 0 && (
                <div className="admin-empty">Khách chưa đặt sân.</div>
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
