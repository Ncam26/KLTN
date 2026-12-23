import { CalendarCheck2, CalendarDays, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import './BookingHistoryStatus.css';
import {
  getMyBookings,
  submitBankTransfer,
  cancelMyBooking,
} from '../../services/courtApi';

const bookingStatusNames = {
  pending: 'Chờ duyệt – chưa giữ sân',
  confirmed: 'Đã duyệt – đang giữ sân',
  in_use: 'Đang sử dụng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy – không giữ sân',
};

const paymentStatusNames = {
  pending: 'Đã báo chuyển khoản – chờ đối soát',
  paid: 'Đã xác nhận nhận tiền',
  failed: 'Thanh toán không thành công',
  expired: 'Đã hết hạn thanh toán',
  unpaid: 'Chưa thanh toán',
};

const paymentMethodNames = {
  pay_at_court: 'Thanh toán tại sân',
  bank_transfer: 'Chuyển khoản ACB',
};

function formatDate(value) {
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN');
}

function formatTime(value) {
  return String(value || '').slice(0, 5);
}

export function MyBookings({ bookings, setPage, showNotice }) {
  const [items, setItems] = useState(bookings);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    loadBookings();
  }, []);

  async function loadBookings() {
    try {
      setLoading(true);
      const data = await getMyBookings();
      setItems(data);
    } catch (error) {
      showNotice?.(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <div className="page-title">
        <div>
          <p className="eyebrow green">LỊCH CỦA BẠN</p>
          <h1>Lịch sử đặt sân</h1>
        </div>
      </div>
      <div className="payment-method-options">
        <label>
          Trạng thái sân{' '}
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">Tất cả</option>
            {Object.entries(bookingStatusNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại lịch{' '}
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="single">Đặt lẻ</option>
            <option value="monthly">Đặt theo tháng</option>
          </select>
        </label>
        <button type="button" onClick={loadBookings} disabled={loading}>
          Làm mới
        </button>
      </div>

      {loading && <div className="admin-empty">Đang tải lịch đặt sân...</div>}

      {!loading && items.length > 0 && (
        <div className="booking-history">
          {items
            .filter(
              (item) =>
                (!statusFilter || item.status === statusFilter) &&
                (!typeFilter || (item.booking_type || 'single') === typeFilter),
            )
            .map((item) => (
              <article key={item.id}>
                <div className="calendar-icon">
                  <CalendarCheck2 size={23} />
                </div>

                <div className="my-booking-info">
                  <b>{item.court?.name}</b>
                  <p>
                    {item.series_id
                      ? `Lịch tháng ${item.series_id.slice(0, 8)}`
                      : 'Khách đặt lẻ'}
                  </p>
                  <p>
                    {formatDate(item.booking_date)}
                    {' · '}
                    {formatTime(item.start_time)}
                    {' – '}
                    {formatTime(item.end_time)}
                  </p>
                  <dl className="booking-history-status">
                    <div>
                      <dt>Trạng thái sân</dt>
                      <dd>{bookingStatusNames[item.status] || 'Chưa có thông tin'}</dd>
                    </div>
                    <div>
                      <dt>Trạng thái thanh toán</dt>
                      <dd>{paymentStatusNames[item.payment_status] || 'Chưa có thông tin'}</dd>
                    </div>
                  </dl>
                  <small>Phương thức: {paymentMethodNames[item.payment_method] || 'Chưa có thông tin'}</small>
                  {item.action_reason && <p>{item.action_reason}</p>}
                  {Number(item.discount_amount) > 0 && (
                    <p>
                      Mã {item.promotion_code}: đã giảm{' '}
                      {Number(item.discount_amount).toLocaleString('vi-VN')}đ
                    </p>
                  )}
                  {['pending', 'confirmed'].includes(item.status) &&
                    new Date(`${String(item.booking_date).slice(0, 10)}T${item.start_time}+07:00`) > new Date() &&
                    !['paid', 'pending'].includes(item.payment_status) && (
                      <button
                        type="button"
                        disabled={busy === item.id}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              item.series_id && item.status === 'pending'
                                ? 'Hủy toàn bộ lịch tháng đang chờ duyệt?'
                                : 'Hủy riêng buổi đặt sân này?',
                            )
                          )
                            return;
                          setBusy(item.id);
                          try {
                            const result = await cancelMyBooking(item.id);
                            showNotice?.(result.message);
                            await loadBookings();
                          } catch (error) {
                            showNotice?.(error.message);
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        {item.series_id && item.status === 'pending'
                          ? 'Hủy cả lịch tháng'
                          : 'Hủy buổi này'}
                      </button>
                    )}
                  <details>
                    <summary>Chi tiết xử lý</summary>
                    {item.histories?.length ? (
                      item.histories.map((history) => (
                        <p key={history.id}>
                          {history.created_at &&
                            new Date(history.created_at).toLocaleString('vi-VN')}{' '}
                          · {history.action} ·{' '}
                          {history.reason || bookingStatusNames[history.new_status]}
                        </p>
                      ))
                    ) : (
                      <p>Chưa có thao tác xử lý của admin.</p>
                    )}
                  </details>
                  {item.bank_transfer && (
                    <details>
                      <summary>Thông tin chuyển khoản sau duyệt</summary>
                      <img
                        src={item.bank_transfer.qr_url}
                        alt={`QR thanh toán phiếu ${item.id}`}
                        width="220"
                      />
                      <p>
                        {item.bank_transfer.bank_name} ·{' '}
                        {item.bank_transfer.account_number} ·{' '}
                        {item.bank_transfer.account_name}
                      </p>
                      <p>Nội dung: {item.bank_transfer.transfer_content}</p>
                      <button
                        type="button"
                        disabled={busy === item.id || item.payment_status === 'pending'}
                        onClick={async () => {
                          setBusy(item.id);
                          try {
                            const result = await submitBankTransfer(item.id);
                            showNotice?.(result.message);
                            await loadBookings();
                          } catch (error) {
                            showNotice?.(error.message);
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        Tôi đã chuyển khoản
                      </button>
                    </details>
                  )}
                </div>

                <strong>
                  {Number(item.total_price || item.price || 0).toLocaleString('vi-VN')}đ
                </strong>
              </article>
            ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <section className="empty">
          <div className="empty-icon">
            <CalendarDays size={33} />
          </div>
          <h2>Chưa có lịch đặt nào</h2>
          <p>Hãy chọn một sân thật ưng ý cho trận đấu tiếp theo.</p>
          <button type="button" onClick={() => setPage('booking')}>
            Tìm sân ngay <ChevronRight size={16} />
          </button>
        </section>
      )}
    </main>
  );
}
