import { CourtImage } from '../CourtImage';
import './CourtDetails.css';
import { ChevronRight, Heart, MapPin, Star, Wrench } from 'lucide-react';
import { formatDate, isMaintenance } from '../../utils';

export function CourtCard({ court, selectCourt, favorite, toggleFavorite }) {
  const closed = isMaintenance(court);

  return (
    <article className={`court-card${closed ? ' closed' : ''}`}>
      <div className="image-wrap">
<CourtImage src={court.image} alt={court.name} code={court.code} />
        {closed && <span className="court-status-badge">Bảo trì</span>}
        <span className="distance">
          <MapPin size={13} /> {court.area.split(',')[0]}
        </span>
        <button
          className={favorite ? 'heart liked' : 'heart'}
          onClick={() => toggleFavorite(court.id)}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="court-info">
        <div className="rating">
          <Star size={14} fill="currentColor" /> {court.rating} <span>(125 lượt)</span>
        </div>
        <h3>{court.name}</h3>
        <p>
          <MapPin size={15} /> {court.area}
        </p>
        {closed && court.maintenance && (
          <p className="repair-note">
            <Wrench size={14} /> {court.maintenance.reason}
            {court.maintenance.endDate
              ? ` · dự kiến xong ${formatDate(court.maintenance.endDate)}`
              : ''}
          </p>
        )}
        <div className="tags">
          {(court.amenities || []).map((amenity) => (
            <span key={amenity}>{amenity}</span>
          ))}
        </div>
        <details className="court-facts">
          <summary>
            Xem chi tiết sân <ChevronRight size={16} aria-hidden="true" />
          </summary>
          <div className="court-facts__body">
            <dl>
              <div>
                <dt>Giờ mở cửa</dt>
                <dd>
                  {[court.openingTime, court.closingTime].filter(Boolean).join(' – ') ||
                    'Chưa cập nhật'}
                </dd>
              </div>
              <div>
                <dt>Giá mỗi giờ</dt>
                <dd>{Number(court.price).toLocaleString('vi-VN')}đ {court.rate_bands?.length ? '(cơ bản)' : ''}</dd>
              </div>
              <div>
                <dt>Mã sân</dt>
                <dd>{court.code || '—'}</dd>
              </div>
              <div>
                <dt>Trạng thái</dt>
                <dd>{court.status || 'Chưa cập nhật'}</dd>
              </div>
              <div className="court-facts__address">
                <dt>Địa chỉ</dt>
                <dd>{court.area}</dd>
              </div>
            </dl>
            {court.description && <p>{court.description}</p>}
            {!closed && (
              <button type="button" onClick={() => selectCourt(court)}>
                Xem lịch giờ trống <ChevronRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </details>
        <div className="card-bottom">
          <strong>
            {court.price.toLocaleString('vi-VN')}đ <small>/ giờ{court.rate_bands?.length ? ' cơ bản' : ''}</small>
          </strong>
          <button onClick={() => selectCourt(court)}>
            {closed ? 'Xem lịch ngày khác' : 'Đặt sân'}
            {!closed && <ChevronRight size={15} />}
          </button>
        </div>
      </div>
    </article>
  );
}
