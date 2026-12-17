import { formatMoney } from '../../utils';
import '../../styles/CourtBookingBreakdown.css';

export function CourtBookingBreakdown({ courts, maximum }) {
  return courts.map((court) => (
    <details key={court.id} name="court-report" className="court-breakdown">
      <summary>
        <strong>{[court.code, court.name].filter(Boolean).join(' – ')}</strong>
        <span className="court-breakdown-bar" aria-hidden="true">
          <i style={{ width: (100 * court.booking_count) / maximum + '%' }} />
        </span>
        <span>{court.booking_count} lượt</span>
        <span className="court-breakdown-arrow" aria-hidden="true">
          ⌄
        </span>
      </summary>
      {Number(court.booking_count) === 0 ? (
        <p>Sân chưa có lượt đặt trong kỳ này.</p>
      ) : (
        <dl>
          {[
            ['Khách đã đặt', court.customers],
            ['Đặt lẻ', court.single_sessions + ' buổi'],
            [
              'Đặt tháng',
              court.monthly_series + ' chuỗi · ' + court.monthly_sessions + ' buổi',
            ],
            ['Chờ duyệt', court.pending + ' buổi'],
            ['Đã duyệt', court.approved + ' buổi'],
            ['Đã hủy', court.cancelled + ' buổi'],
            ['Đã thu cho lịch trong kỳ', formatMoney(court.revenue)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </details>
  ));
}
