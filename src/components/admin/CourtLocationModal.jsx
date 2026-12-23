import { ExternalLink, MapPin, X } from 'lucide-react';
import { useState } from 'react';
import { updateCourtLocation } from '../../services/courtApi';

export function CourtLocationModal({ court, onClose, onSaved, showNotice }) {
  const [latitude, setLatitude] = useState(court.latitude ?? '');
  const [longitude, setLongitude] = useState(court.longitude ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (
      latitude === '' ||
      longitude === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setError('Nhập đủ vĩ độ từ -90 đến 90 và kinh độ từ -180 đến 180.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const data = await updateCourtLocation(court.id, {
        latitude: lat,
        longitude: lng,
      });
      onSaved(data.court);
      showNotice(data.message);
      onClose();
    } catch (requestError) {
      setError(
        requestError.errors?.latitude?.[0] ||
          requestError.errors?.longitude?.[0] ||
          requestError.message,
      );
    } finally {
      setSaving(false);
    }
  }

  async function clearLocation() {
    setSaving(true);
    setError('');

    try {
      const data = await updateCourtLocation(court.id, {
        latitude: null,
        longitude: null,
      });
      onSaved(data.court);
      showNotice(data.message);
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="court-form-modal court-location-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="court-location-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="close" onClick={onClose}>
          <X size={18} />
        </button>

        <p className="eyebrow green">VỊ TRÍ DỰ BÁO</p>
        <h2 id="court-location-title">
          {court.code} - {court.name}
        </h2>
        <p className="court-form-intro">
          Mở đúng điểm sân trên Google Maps, nhấp chuột phải vào điểm đó rồi sao chép
          cặp số tọa độ. Dán số thứ nhất vào vĩ độ, số thứ hai vào kinh độ.
        </p>

        <a
          className="location-map-link"
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(court.area)}`}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin size={16} /> Mở địa chỉ trên Google Maps <ExternalLink size={14} />
        </a>

        <form onSubmit={save}>
          <div className="court-form-row">
            <label>
              Vĩ độ (Latitude)
              <input
                type="number"
                step="0.0000001"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
                placeholder="Ví dụ: 10.762622"
              />
            </label>
            <label>
              Kinh độ (Longitude)
              <input
                type="number"
                step="0.0000001"
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
                placeholder="Ví dụ: 106.660172"
              />
            </label>
          </div>

          {error && <p className="form-error location-error">{error}</p>}

          <div className="repair-actions">
            {(court.latitude != null || court.longitude != null) && (
              <button
                type="button"
                className="ghost danger-text"
                onClick={clearLocation}
                disabled={saving}
              >
                Xóa vị trí
              </button>
            )}
            <button type="button" className="ghost" onClick={onClose} disabled={saving}>
              Hủy
            </button>
            <button type="submit" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu vị trí'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
