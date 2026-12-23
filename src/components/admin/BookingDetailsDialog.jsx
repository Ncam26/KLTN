import { CalendarDays, Banknote, Check, Clock3, Play, X } from 'lucide-react';
import { formatDate, formatMoney, today } from '../../utils';

export function BookingDetailsDialog({
  selected,
  setSelected,
  courts,
  schedule,
  setSchedule,
  reason,
  setReason,
  rescheduleBooking,
  confirmBooking,
  rejectTransfer,
  markBookingPaid,
  startBooking,
  completeBooking,
  cancelBooking,
  statusNames,
  paymentNames,
  paymentMethodNames,
  timeValue,
}) {
  return (
    <div className="overlay" onClick={() => setSelected(null)}>
      <section
        className="booking-process-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="close" onClick={() => setSelected(null)}>
          <X size={18} />
        </button>

        <p className="eyebrow green">PHIẾU ĐẶT SÂN</p>

        <h2>Phiếu #{selected.id}</h2>

        <div className="booking-detail-box">
          <p>
            <b>Khách hàng:</b> {selected.user?.name} (#
            {selected.user_id ?? selected.user?.id})
          </p>

          <p>
            <b>Email:</b> {selected.user?.email}
          </p>

          <p>
            <b>Sân:</b> {selected.court?.name}
          </p>

          <p>
            <b>Lịch chơi:</b> {formatDate(String(selected.booking_date).slice(0, 10))} ·{' '}
            {timeValue(selected.start_time)}–{timeValue(selected.end_time)}
            {' · '}
            {selected.series_id ? 'Đặt tháng' : 'Đặt lẻ'}
          </p>
          <p>
            <b>Trạng thái:</b> {statusNames[selected.status]}
          </p>

          <p>
            <b>Thanh toán:</b> {paymentNames[selected.payment_status]}
          </p>

          <p>
            <b>Phương thức:</b>{' '}
            {paymentMethodNames[selected.payment_method] || 'Thanh toán tại sân'}
          </p>

          <p>
            <b>Tổng tiền:</b> {formatMoney(selected.total_price)}
          </p>
        </div>

        {['pending', 'confirmed'].includes(selected.status) && (
          <form className="booking-reschedule" onSubmit={rescheduleBooking}>
            <h3>Đổi lịch đặt sân</h3>

            <div className="repair-dates">
              <label>
                Sân mới
                <select
                  value={schedule.court_id}
                  onChange={(event) =>
                    setSchedule({
                      ...schedule,
                      court_id: event.target.value,
                    })
                  }
                >
                  {courts.map((court) => (
                    <option key={court.id} value={court.id}>
                      {court.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Ngày mới
                <input
                  type="date"
                  min={today()}
                  value={schedule.booking_date}
                  onChange={(event) =>
                    setSchedule({
                      ...schedule,
                      booking_date: event.target.value,
                    })
                  }
                />
              </label>
            </div>

            <div className="repair-dates">
              <label>
                Giờ bắt đầu
                <input
                  type="time"
                  value={schedule.start_time}
                  onChange={(event) =>
                    setSchedule({
                      ...schedule,
                      start_time: event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Giờ kết thúc
                <input
                  type="time"
                  value={schedule.end_time}
                  onChange={(event) =>
                    setSchedule({
                      ...schedule,
                      end_time: event.target.value,
                    })
                  }
                />
              </label>
            </div>

            <label>
              Lý do đổi lịch, hủy hoặc từ chối đối soát
              <textarea
                rows={2}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ví dụ: Khách yêu cầu đổi giờ..."
              />
            </label>

            {!selected.series_id &&
              !['paid', 'pending'].includes(selected.payment_status) && (
                <button type="submit">
                  <CalendarDays size={16} /> Kiểm tra và đổi lịch
                </button>
              )}
          </form>
        )}

        <div className="booking-process-actions">
          {selected.status === 'pending' && (
            <button
              type="button"
              title="Kiểm tra lại lịch trước khi duyệt; chưa xác nhận thu tiền"
              onClick={confirmBooking}
            >
              <Check size={16} />
              {selected.series_id ? 'Duyệt toàn bộ lịch tháng' : 'Duyệt và giữ sân'}
            </button>
          )}

          {['confirmed', 'in_use', 'completed'].includes(selected.status) &&
            selected.payment_status !== 'paid' && (
              <button type="button" className="reopen" onClick={markBookingPaid}>
                <Banknote size={16} />
                {selected.payment_method === 'bank_transfer'
                  ? 'Xác nhận đã nhận tiền'
                  : 'Đã nhận tiền'}
              </button>
            )}

          {selected.status === 'confirmed' && selected.payment_status === 'pending' && (
            <button disabled={!reason.trim()} onClick={rejectTransfer}>Chưa nhận tiền – từ chối đối soát</button>
          )}
          {selected.status === 'confirmed' && selected.payment_status === 'paid' && (
            <button type="button" onClick={startBooking}>
              <Play size={16} />
              Bắt đầu sử dụng
            </button>
          )}

          {selected.status === 'in_use' && selected.payment_status === 'paid' && (
            <button type="button" onClick={completeBooking}>
              <Clock3 size={16} />
              Hoàn thành
            </button>
          )}

          {['pending', 'confirmed'].includes(selected.status) &&
            !['paid', 'pending'].includes(selected.payment_status) && (
              <button type="button" className="danger-button" onClick={cancelBooking}>
                {selected.series_id && selected.status === 'pending'
                  ? 'Hủy cả lịch tháng'
                  : 'Hủy phiếu'}
              </button>
            )}
        </div>
      </section>
    </div>
  );
}
