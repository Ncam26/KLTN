import {
  AlertTriangle,
  Building2,
  CalendarCheck2,
  CalendarDays,
  DollarSign,
  Users,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getDashboard } from '../../services/adminApi';
import { formatDate, formatMoney } from '../../utils';
import { Stat } from './Stat';

const statusNames = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  in_use: 'Đang sử dụng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

function shortTime(value) {
  return value ? String(value).slice(0, 5) : '';
}

export function AdminDashboard({ setAdminPage, showNotice }) {
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      setLoading(true);

      const result = await getDashboard();

      setData(result);
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <div className="admin-loading">Đang tải tổng quan...</div>;
  }

  if (!data) {
    return <div className="admin-empty">Không tải được dữ liệu tổng quan.</div>;
  }

  return (
    <>
      <section className="admin-heading">
        <div>
          <p className="eyebrow green">TỔNG QUAN HÔM NAY</p>

          <h2>Hoạt động sân cầu lông</h2>
        </div>

        <button type="button" onClick={() => setAdminPage('bookings')}>
          <CalendarDays size={16} />
          Xem lịch hôm nay
        </button>
      </section>

      <section className="stat-grid">
        <Stat
          icon={CalendarCheck2}
          label="Lịch đặt hôm nay"
          value={data.today.total_bookings}
          change={`${data.today.pending_bookings} phiếu chờ xác nhận`}
          color="green"
        />

        <Stat
          icon={DollarSign}
          label="Doanh thu hôm nay"
          value={formatMoney(data.today.revenue)}
          change={`Tháng này ${formatMoney(data.month.revenue)}`}
          color="blue"
        />

        <Stat
          icon={Users}
          label="Tổng khách hàng"
          value={data.customers.total}
          change={`${data.customers.new_today} khách mới hôm nay`}
          color="green"
        />

        <Stat
          icon={Building2}
          label="Sân hoạt động"
          value={`${data.courts.active}/${data.courts.total}`}
          change={`${data.courts.maintenance} sân bảo trì`}
          color="blue"
        />

        <Stat
          icon={Wrench}
          label="Thiết bị có vấn đề"
          value={data.equipment.problems}
          change={`${data.equipment.repairing} thiết bị đang sửa`}
          color="green"
        />
      </section>

      {(data.today.pending_bookings > 0 || data.equipment.overdue_repairs > 0) && (
        <section className="dashboard-alerts">
          {data.today.pending_bookings > 0 && (
            <button type="button" onClick={() => setAdminPage('bookings')}>
              <AlertTriangle size={18} />

              <span>
                <b>{data.today.pending_bookings} phiếu đang chờ xác nhận</b>

                <small>Hãy kiểm tra và xử lý phiếu đặt sân.</small>
              </span>
            </button>
          )}

          {data.equipment.overdue_repairs > 0 && (
            <button type="button" onClick={() => setAdminPage('equipment')}>
              <AlertTriangle size={18} />

              <span>
                <b>{data.equipment.overdue_repairs} phiếu sửa đã quá hạn</b>

                <small>Kiểm tra ngày hoàn thành dự kiến.</small>
              </span>
            </button>
          )}
        </section>
      )}

      <section className="dashboard-columns">
        <div className="dashboard-panel">
          <div className="dashboard-panel-title">
            <div>
              <h3>Lịch sân hôm nay</h3>
              <p>Các phiếu chưa kết thúc</p>
            </div>

            <button type="button" onClick={() => setAdminPage('bookings')}>
              Xem tất cả
            </button>
          </div>

          {data.today_schedule.length === 0 && (
            <div className="admin-empty">Hôm nay chưa có lịch sân.</div>
          )}

          {data.today_schedule.map((booking) => (
            <article className="dashboard-booking" key={booking.id}>
              <div className="dashboard-time">{shortTime(booking.start_time)}</div>

              <div>
                <b>{booking.user?.name}</b>

                <p>
                  {booking.court?.code ? `${booking.court.code} - ` : ''}
                  {booking.court?.name}
                </p>
              </div>

              <span className={`booking-status ${booking.status}`}>
                {statusNames[booking.status]}
              </span>
            </article>
          ))}
        </div>

        <div className="dashboard-panel">
          <div className="dashboard-panel-title">
            <div>
              <h3>Phiếu tạo gần đây</h3>
              <p>8 yêu cầu mới nhất</p>
            </div>
          </div>

          {data.recent_bookings.length === 0 && (
            <div className="admin-empty">Chưa có phiếu đặt sân.</div>
          )}

          {data.recent_bookings.map((booking) => (
            <article className="dashboard-booking recent" key={booking.id}>
              <div>
                <b>
                  #{booking.id} – {booking.user?.name}
                </b>

                <p>
                  {formatDate(String(booking.booking_date).slice(0, 10))}
                  {' · '}
                  {shortTime(booking.start_time)}
                </p>
              </div>

              <span className={`booking-status ${booking.status}`}>
                {statusNames[booking.status]}
              </span>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
