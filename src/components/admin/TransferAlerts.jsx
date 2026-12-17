import { formatDate, formatMoney } from '../../utils';
import './TransferAlerts.css';

export function TransferAlerts({ items, openDetail, timeValue }) {
  if (items.length === 0) return null;

  return (
    <section className="transfer-alerts" aria-label="Chuyển khoản chờ đối soát">
      <h3>Chuyển khoản chờ đối soát ({items.length})</h3>
      <p>
        Khách đã báo chuyển khoản. Kiểm tra tiền vào tài khoản ACB trước khi xác nhận.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <div>
              <strong>
                Phiếu #{item.id} · {item.user?.name || 'Chưa rõ tên khách'}
              </strong>
              <span>
                {item.court?.name || 'Sân #' + item.court_id} ·{' '}
                {formatDate(String(item.booking_date).slice(0, 10))} ·{' '}
                {timeValue(item.start_time)}–{timeValue(item.end_time)}
              </span>
              <span>
                {formatMoney(item.total_price)} · Nội dung: DAT SAN PHIEU {item.id}
              </span>
            </div>
            <button type="button" onClick={() => openDetail(item)}>
              Đối soát phiếu #{item.id}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
