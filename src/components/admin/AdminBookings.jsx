import { useState } from 'react';
import { needsBankCheck, useAdminBookings } from './useAdminBookings';
import { TransferAlerts } from './TransferAlerts';
import { BookingDetailsDialog } from './BookingDetailsDialog';
import { CustomerBookingGroups } from './CustomerBookingGroups';
import { Eye } from 'lucide-react';
import { processBooking } from '../../services/bookingAdminApi';
import { formatDate, formatMoney, today } from '../../utils';

const statusNames = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  in_use: 'Đang sử dụng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

const paymentNames = {
  unpaid: 'Chưa thanh toán',
  pending: 'Chờ kiểm tra chuyển khoản',
  paid: 'Đã thanh toán',
  failed: 'Chưa thanh toán',
  expired: 'Đã hết hạn',
};

const paymentMethodNames = {
  pay_at_court: 'Thanh toán tại sân',
  bank_transfer: 'Chuyển khoản ACB',
};

function timeValue(value) {
  return value ? String(value).slice(0, 5) : '';
}

export function AdminBookings({ courts, showNotice }) {
  const { bookings, loading, loadBookings } = useAdminBookings(showNotice);

  const [filter, setFilter] = useState('');

  const [selected, setSelected] = useState(null);

  const [reason, setReason] = useState('');

  const [schedule, setSchedule] = useState({
    court_id: '',
    booking_date: today(),
    start_time: '',
    end_time: '',
  });

  function openDetail(booking) {
    setSelected(booking);
    setReason('');

    setSchedule({
      court_id: String(booking.court_id),
      booking_date: String(booking.booking_date).slice(0, 10),
      start_time: timeValue(booking.start_time),
      end_time: timeValue(booking.end_time),
    });
  }

  async function runAction(action, extraData = {}) {
    if (!selected) {
      return;
    }

    try {
      const data = await processBooking(selected.id, {
        action,
        ...extraData,
      });

      showNotice(data.message);
      setSelected(data.booking);
      await loadBookings();
    } catch (error) {
      showNotice(error.message);
    }
  }

  function confirmBooking() {
    runAction('confirm');
  }

  function startBooking() {
    runAction('start');
  }

  function completeBooking() {
    runAction('complete');
  }

  function markBookingPaid() {
    runAction('mark_paid');
  }

  function cancelBooking() {
    if (!reason.trim()) {
      showNotice('Vui lòng nhập lý do hủy phiếu.');
      return;
    }

    if (
      selected.series_id &&
      selected.status === 'pending' &&
      !window.confirm('Hủy toàn bộ các buổi đang chờ trong lịch tháng này?')
    )
      return;

    runAction('cancel', {
      reason: reason.trim(),
    });
  }

  function rescheduleBooking(event) {
    event.preventDefault();

    if (!reason.trim()) {
      showNotice('Vui lòng nhập lý do đổi lịch.');
      return;
    }

    runAction('reschedule', {
      ...schedule,
      court_id: Number(schedule.court_id),
      reason: reason.trim(),
    });
  }

  const waitingBankPayment = bookings.filter(
    (item) =>
      item.status === 'confirmed' &&
      item.payment_method === 'bank_transfer' &&
      item.payment_status === 'unpaid',
  ).length;

  const waitingBankCheck = bookings
    .filter(needsBankCheck)
    .sort((a, b) =>
      String(b.updated_at || '').localeCompare(String(a.updated_at || '')),
    );
  const visibleBookings = bookings.filter((item) => !filter || item.status === filter);

  const waitingConfirmation = bookings.filter(
    (item) => item.status === 'pending' && item.payment_method !== 'bank_transfer',
  ).length;

  return (
    <section>
      <div className="admin-heading">
        <div>
          <p className="eyebrow green">QUẢN LÝ ĐẶT SÂN</p>

          <h2>Danh sách phiếu đặt sân</h2>
        </div>

        <select
          className="filter-select"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>

          <option value="pending">Chờ xác nhận</option>

          <option value="confirmed">Đã xác nhận</option>

          <option value="in_use">Đang sử dụng</option>

          <option value="completed">Hoàn thành</option>

          <option value="cancelled">Đã hủy</option>
        </select>
      </div>

      <p className="admin-hint">
        Admin xử lý phiếu theo trạng thái. Phiếu hoàn thành hoặc đã hủy chỉ được xem,
        không được sửa lịch.
      </p>

      {waitingBankPayment > 0 && (
        <div className="booking-admin-notice">
          Có <b>{waitingBankPayment}</b> phiếu đang giữ chỗ và chờ khách chuyển khoản.
        </div>
      )}

      <TransferAlerts
        items={waitingBankCheck}
        openDetail={openDetail}
        timeValue={timeValue}
      />

      {waitingConfirmation > 0 && (
        <div className="booking-admin-notice">
          Có <b>{waitingConfirmation}</b> yêu cầu thanh toán tại sân đang chờ xác nhận.
        </div>
      )}

      {loading && <p>Đang tải danh sách...</p>}

      {!loading && visibleBookings.length === 0 && (
        <div className="admin-empty">Chưa có phiếu đặt sân.</div>
      )}

      <CustomerBookingGroups
        bookings={visibleBookings}
        renderBooking={(booking) => (
          <article key={booking.id}>
            <div className="booking-main">
              <b>
                #{booking.id} – {booking.court?.name}
              </b>

              <p>
                {formatDate(String(booking.booking_date).slice(0, 10))}
                {' · '}
                {timeValue(booking.start_time)}
                {' – '}
                {timeValue(booking.end_time)}
              </p>

              <p>
                Khách: {booking.user?.name}
                {' · '}
                {booking.user?.phone || booking.user?.email}
              </p>
            </div>

            <strong>{formatMoney(booking.total_price)}</strong>

            <div className="booking-statuses">
              <span className={`booking-status ${booking.status}`}>
                {statusNames[booking.status]}
              </span>

              <span
                className={
                  booking.payment_status === 'paid' ? 'success' : 'maintenance'
                }
              >
                {paymentNames[booking.payment_status] || 'Chưa thanh toán'}
              </span>
            </div>

            <button type="button" onClick={() => openDetail(booking)}>
              <Eye size={15} />
              Chi tiết / Xử lý
            </button>
          </article>
        )}
      />

      {selected && (
        <BookingDetailsDialog
          selected={selected}
          setSelected={setSelected}
          courts={courts}
          schedule={schedule}
          setSchedule={setSchedule}
          reason={reason}
          setReason={setReason}
          rescheduleBooking={rescheduleBooking}
          confirmBooking={confirmBooking}
          rejectTransfer={() => runAction('reject_transfer', { reason: reason.trim() })}
          markBookingPaid={markBookingPaid}
          startBooking={startBooking}
          completeBooking={completeBooking}
          cancelBooking={cancelBooking}
          statusNames={statusNames}
          paymentNames={paymentNames}
          paymentMethodNames={paymentMethodNames}
          timeValue={timeValue}
        />
      )}
    </section>
  );
}
