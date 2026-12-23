import { CourtBookingBreakdown } from './CourtBookingBreakdown';
import { CalendarDays, Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { exportReport, getReports } from '../../services/adminApi';
import { formatDate, formatMoney } from '../../utils';

function dateValue(addDays = 0) {
  const date = new Date();

  date.setDate(date.getDate() + addDays);

  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, '0');

  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function AdminReports({ showNotice }) {
  const [startDate, setStartDate] = useState(dateValue(-29));

  const [endDate, setEndDate] = useState(dateValue());

  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadReports();
  }, []);

  async function loadReports(event) {
    event?.preventDefault();

    if (endDate < startDate) {
      showNotice('Ngày kết thúc không hợp lệ.');
      return;
    }

    try {
      setLoading(true);

      const result = await getReports(startDate, endDate);

      setData(result);
    } catch (error) {
      showNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function downloadCsv() {
    try {
      await exportReport(startDate, endDate);

      showNotice('Đã xuất báo cáo CSV.');
    } catch (error) {
      showNotice(error.message);
    }
  }

  const maxRevenue = useMemo(() => {
    if (!data?.revenue?.length) {
      return 1;
    }

    return Math.max(...data.revenue.map((item) => Number(item.revenue || 0)), 1);
  }, [data]);

  const maxCourtBookings = useMemo(() => {
    if (!data?.courts?.length) {
      return 1;
    }

    return Math.max(...data.courts.map((item) => Number(item.booking_count || 0)), 1);
  }, [data]);

  if (!data && loading) {
    return <div className="admin-loading">Đang tải báo cáo...</div>;
  }

  return (
    <section>
      <div className="admin-heading">
        <div>
          <p className="eyebrow green">BÁO CÁO THỐNG KÊ</p>

          <h2>Hoạt động kinh doanh</h2>
        </div>

        <button type="button" onClick={downloadCsv}>
          <Download size={16} />
          Xuất CSV
        </button>
      </div>

      <form className="report-filter" onSubmit={loadReports}>
        <label>
          Từ ngày
          <input
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>

        <label>
          Đến ngày
          <input
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>

        <button type="submit" disabled={loading}>
          <CalendarDays size={16} />

          {loading ? 'Đang thống kê...' : 'Xem báo cáo'}
        </button>
      </form>

      {data && (
        <>
          <div className="report-summary">
            <article>
              <span>Doanh thu theo ngày chơi</span>
              <b>{formatMoney(data.summary.revenue)}</b>
              <small>Chỉ tính phiếu đã thanh toán</small>
            </article>

            <article>
              <span>Chi phí sửa chữa</span>
              <b>{formatMoney(data.summary.repair_cost)}</b>
              <small>Chi phí thực tế đã hoàn tất</small>
            </article>

            <article>
              <span>Lợi nhuận tạm tính</span>
              <b>{formatMoney(data.summary.temporary_profit)}</b>
              <small>Chưa trừ điện, nước và lương</small>
            </article>

            <article>
              <span>Tổng lượt đặt</span>
              <b>{data.summary.total_bookings}</b>
              <small>{data.summary.unique_customers} khách hàng</small>
            </article>

            <article>
              <span>Tỷ lệ hủy</span>
              <b>{data.summary.cancel_rate}%</b>
              <small>{data.summary.cancelled_bookings} phiếu đã hủy</small>
            </article>
          </div>

          <div className="report-columns">
            <section className="report-panel">
              <h3>Doanh thu theo ngày</h3>

              {data.revenue.map((item) => (
                <div className="report-bar-row" key={item.date}>
                  <span>{formatDate(String(item.date).slice(0, 10))}</span>

                  <div>
                    <i
                      style={{
                        width: `${(Number(item.revenue) / maxRevenue) * 100}%`,
                      }}
                    />
                  </div>

                  <b>{formatMoney(item.revenue)}</b>
                </div>
              ))}

              {data.revenue.length === 0 && (
                <div className="admin-empty">
                  Chưa có doanh thu trong khoảng ngày này.
                </div>
              )}
            </section>

            <section className="report-panel">
              <h3>Lượt đặt theo sân</h3>

              <CourtBookingBreakdown courts={data.courts} maximum={maxCourtBookings} />

              {data.courts.length === 0 && (
                <div className="admin-empty">Chưa có lượt đặt sân.</div>
              )}
            </section>
          </div>

          <section className="report-panel peak-panel">
            <h3>Khung giờ đông khách</h3>

            <div className="peak-hours">
              {data.peakHours.map((item, index) => (
                <article key={item.start_time}>
                  <span>#{index + 1}</span>

                  <b>{String(item.start_time).slice(0, 5)}</b>

                  <small>{item.booking_count} lượt đặt</small>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
