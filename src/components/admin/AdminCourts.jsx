import { CourtImage } from '../CourtImage';
import { useState } from 'react';
import { ImagePlus, MapPin, Plus, Wrench, X } from 'lucide-react';
import { REPAIR_REASONS } from '../../data';
import { formatDate, isMaintenance, today } from '../../utils';
import { createCourt, maintenanceCourt, reopenCourt } from '../../services/courtApi';
import { CourtRates } from './CourtRates';
import { CourtLocationModal } from './CourtLocationModal';

const amenityOptions = ['Giữ xe', 'Phòng thay đồ', 'Wifi', 'Cho thuê vợt', 'Nước uống'];

const emptyCourtForm = {
  code: '',
  name: '',
  area: '',
  price: '',
  openingTime: '06:00',
  closingTime: '22:00',
  amenities: [],
  image: null,
};

export function AdminCourts({ courts, saveCourts, showNotice }) {
  const [adding, setAdding] = useState(false);
  const [savingCourt, setSavingCourt] = useState(false);
  const [courtForm, setCourtForm] = useState(emptyCourtForm);
  const [imagePreview, setImagePreview] = useState('');
  const [errors, setErrors] = useState({});
  const [locating, setLocating] = useState(null);
  const [pricing, setPricing] = useState(null);

  const [editing, setEditing] = useState(null);
  const [savingRepair, setSavingRepair] = useState(false);

  const [repairForm, setRepairForm] = useState({
    reason: REPAIR_REASONS[0],
    description: '',
    startDate: '',
    endDate: '',
  });

  function firstError(name) {
    const error = errors[name];

    if (Array.isArray(error)) {
      return error[0];
    }

    return error || '';
  }

  function updateCourtForm(event) {
    const { name, value } = event.target;

    setCourtForm((current) => ({
      ...current,
      [name]: value,
    }));

    setErrors((current) => ({
      ...current,
      [name]: null,
      general: null,
    }));
  }

  function toggleAmenity(amenity) {
    setCourtForm((current) => {
      const selected = current.amenities.includes(amenity);

      return {
        ...current,
        amenities: selected
          ? current.amenities.filter((item) => item !== amenity)
          : [...current.amenities, amenity],
      };
    });
  }

  function selectImage(event) {
    const file = event.target.files[0];

    if (!file) {
      return;
    }

    setCourtForm((current) => ({
      ...current,
      image: file,
    }));

    setImagePreview(URL.createObjectURL(file));

    setErrors((current) => ({
      ...current,
      image_file: null,
    }));
  }

  function validateCourt() {
    const nextErrors = {};

    if (!courtForm.code.trim()) {
      nextErrors.code = 'Vui lòng nhập mã sân.';
    }

    if (!courtForm.name.trim()) {
      nextErrors.name = 'Vui lòng nhập tên sân.';
    }

    if (!courtForm.area.trim()) {
      nextErrors.area = 'Vui lòng nhập địa chỉ sân.';
    }

    if (!courtForm.price || Number(courtForm.price) < 1000) {
      nextErrors.price = 'Giá sân phải từ 1.000 đồng.';
    }

    if (courtForm.closingTime <= courtForm.openingTime) {
      nextErrors.closing_time = 'Giờ đóng cửa phải sau giờ mở cửa.';
    }

    if (!courtForm.image) {
      nextErrors.image_file = 'Vui lòng chọn hình ảnh sân.';
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  async function saveNewCourt(event) {
    event.preventDefault();

    if (!validateCourt()) {
      return;
    }

    const formData = new FormData();

    formData.append('code', courtForm.code.trim().toUpperCase());

    formData.append('name', courtForm.name.trim());

    formData.append('area', courtForm.area.trim());

    formData.append('price', courtForm.price);

    formData.append('opening_time', courtForm.openingTime);

    formData.append('closing_time', courtForm.closingTime);

    courtForm.amenities.forEach((amenity) => {
      formData.append('amenities[]', amenity);
    });

    formData.append('image_file', courtForm.image);

    setSavingCourt(true);
    setErrors({});

    try {
      const data = await createCourt(formData);

      saveCourts([...courts, data.court]);

      setAdding(false);
      setCourtForm(emptyCourtForm);
      setImagePreview('');
      showNotice(data.message);
    } catch (error) {
      setErrors({
        ...error.errors,
        general: Object.keys(error.errors || {}).length === 0 ? error.message : null,
      });
    } finally {
      setSavingCourt(false);
    }
  }

  function closeAddCourt() {
    setAdding(false);
    setCourtForm(emptyCourtForm);
    setImagePreview('');
    setErrors({});
  }

  function openRepair(item) {
    setEditing(item);

    setRepairForm({
      reason: item.maintenance?.reason || REPAIR_REASONS[0],

      description: item.maintenance?.description || '',

      startDate: item.maintenance?.startDate || today(),

      endDate: item.maintenance?.endDate || today(),
    });
  }

  async function saveRepair(event) {
    event.preventDefault();

    if (!repairForm.reason || !repairForm.startDate || !repairForm.endDate) {
      showNotice('Vui lòng điền lý do và thời gian bảo trì.');
      return;
    }

    if (repairForm.endDate < repairForm.startDate) {
      showNotice('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
      return;
    }

    setSavingRepair(true);

    try {
      const data = await maintenanceCourt(editing.id, repairForm);

      saveCourts(courts.map((court) => (court.id === editing.id ? data.court : court)));

      setEditing(null);
      showNotice(data.message);
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSavingRepair(false);
    }
  }

  async function handleReopenCourt(item) {
    try {
      const data = await reopenCourt(item.id);

      saveCourts(courts.map((court) => (court.id === item.id ? data.court : court)));

      showNotice(data.message);
    } catch (error) {
      showNotice(error.message);
    }
  }

  return (
    <section>
      <div className="admin-heading">
        <div>
          <p className="eyebrow green">QUẢN LÝ SÂN</p>

          <h2>Danh sách sân</h2>
        </div>

        <button type="button" onClick={() => setAdding(true)}>
          <Plus size={16} />
          Thêm sân
        </button>
      </div>

      <div className="admin-table court-admin-table">
        {courts.map((item) => (
          <article key={item.id}>
<CourtImage src={item.image} alt={item.name} code={item.code} />

            <div>
              <b>{item.code ? `${item.code} - ${item.name}` : item.name}</b>

              <p>{item.area}</p>

              <p>
                Hoạt động: {item.openingTime}
                {' – '}
                {item.closingTime}
              </p>

              {isMaintenance(item) && item.maintenance && (
                <p className="repair-meta">
                  {item.maintenance.reason}
                  {' · '}
                  {formatDate(item.maintenance.startDate)}
                  {' – '}
                  {formatDate(item.maintenance.endDate)}
                </p>
              )}
            </div>

            <strong>
              {item.price.toLocaleString('vi-VN')}
              đ/giờ
            </strong>

            <span className={item.status === 'Hoạt động' ? 'success' : 'maintenance'}>
              {item.status}
            </span>

            <div className="court-actions">
              <button type="button" onClick={() => setPricing(item)}>Bảng giá</button>
              <button
                type="button"
                className={item.latitude == null ? 'location-missing' : ''}
                onClick={() => setLocating(item)}
              >
                <MapPin size={14} />
                {item.latitude == null ? 'Thêm vị trí' : 'Sửa vị trí'}
              </button>

              <button type="button" onClick={() => openRepair(item)}>
                <Wrench size={14} />

                {item.status === 'Bảo trì' ? 'Sửa phiếu' : 'Bảo trì'}
              </button>

              {item.status === 'Bảo trì' && (
                <button
                  type="button"
                  className="reopen"
                  onClick={() => handleReopenCourt(item)}
                >
                  Mở lại
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {pricing && (
        <CourtRates
          court={pricing}
          onClose={() => setPricing(null)}
          onSave={(updated) => {
            saveCourts(courts.map(item => item.id === updated.id ? updated : item));
            setPricing(null);
            showNotice('Đã lưu bảng giá.');
          }}
        />
      )}
      {locating && (
        <CourtLocationModal
          court={locating}
          onClose={() => setLocating(null)}
          onSaved={(updatedCourt) => {
            saveCourts(
              courts.map((item) => (item.id === updatedCourt.id ? updatedCourt : item)),
            );
          }}
          showNotice={showNotice}
        />
      )}

      {adding && (
        <div className="overlay" onClick={closeAddCourt}>
          <section
            className="court-form-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="close" onClick={closeAddCourt}>
              <X size={18} />
            </button>

            <p className="eyebrow green">THÊM SÂN MỚI</p>

            <h2>Thông tin sân</h2>

            <p className="court-form-intro">
              Sân mới sẽ xuất hiện ngay trên trang đặt sân.
            </p>

            {errors.general && <div className="court-form-error">{errors.general}</div>}

            <form onSubmit={saveNewCourt}>
              <div className="court-form-row">
                <label>
                  Mã sân
                  <input
                    name="code"
                    value={courtForm.code}
                    placeholder="S01"
                    onChange={updateCourtForm}
                  />
                  {firstError('code') && (
                    <small className="input-error">{firstError('code')}</small>
                  )}
                </label>

                <label>
                  Tên sân
                  <input
                    name="name"
                    value={courtForm.name}
                    placeholder="Sân Minh Tiến 1"
                    onChange={updateCourtForm}
                  />
                  {firstError('name') && (
                    <small className="input-error">{firstError('name')}</small>
                  )}
                </label>
              </div>

              <label>
                Địa chỉ hoặc khu vực
                <input
                  name="area"
                  value={courtForm.area}
                  placeholder="Quận 7, TP. Hồ Chí Minh"
                  onChange={updateCourtForm}
                />
                {firstError('area') && (
                  <small className="input-error">{firstError('area')}</small>
                )}
              </label>

              <div className="court-form-row">
                <label>
                  Giá mỗi giờ
                  <input
                    name="price"
                    type="number"
                    min="1000"
                    step="1000"
                    value={courtForm.price}
                    placeholder="85000"
                    onChange={updateCourtForm}
                  />
                  {firstError('price') && (
                    <small className="input-error">{firstError('price')}</small>
                  )}
                </label>

                <label>
                  Hình ảnh
                  <div className="court-image-input">
                    <ImagePlus size={17} />

                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={selectImage}
                    />
                  </div>
                  {firstError('image_file') && (
                    <small className="input-error">{firstError('image_file')}</small>
                  )}
                </label>
              </div>

              {imagePreview && (
                <img
                  className="court-image-preview"
                  src={imagePreview}
                  alt="Xem trước sân"
                />
              )}

              <div className="court-form-row">
                <label>
                  Giờ mở cửa
                  <input
                    name="openingTime"
                    type="time"
                    value={courtForm.openingTime}
                    onChange={updateCourtForm}
                  />
                </label>

                <label>
                  Giờ đóng cửa
                  <input
                    name="closingTime"
                    type="time"
                    value={courtForm.closingTime}
                    onChange={updateCourtForm}
                  />
                  {firstError('closing_time') && (
                    <small className="input-error">{firstError('closing_time')}</small>
                  )}
                </label>
              </div>

              <div className="amenity-group">
                <b>Tiện ích</b>

                <div>
                  {amenityOptions.map((amenity) => (
                    <label key={amenity}>
                      <input
                        type="checkbox"
                        checked={courtForm.amenities.includes(amenity)}
                        onChange={() => toggleAmenity(amenity)}
                      />

                      {amenity}
                    </label>
                  ))}
                </div>
              </div>

              <div className="court-form-actions">
                <button type="button" className="ghost" onClick={closeAddCourt}>
                  Hủy
                </button>

                <button type="submit" disabled={savingCourt}>
                  {savingCourt ? 'Đang thêm...' : 'Thêm sân'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {editing && (
        <div className="overlay" onClick={() => setEditing(null)}>
          <section
            className="repair-modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <button type="button" className="close" onClick={() => setEditing(null)}>
              <X size={18} />
            </button>

            <p className="eyebrow green">SỬA CHỮA SÂN</p>

            <h2>{editing.name}</h2>

            <p className="repair-intro">Các ngày bảo trì sẽ không nhận lịch đặt mới.</p>

            <form onSubmit={saveRepair}>
              <label>
                Lý do bảo trì
                <select
                  value={repairForm.reason}
                  onChange={(event) =>
                    setRepairForm({
                      ...repairForm,
                      reason: event.target.value,
                    })
                  }
                >
                  {REPAIR_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Mô tả công việc
                <textarea
                  rows={3}
                  value={repairForm.description}
                  onChange={(event) =>
                    setRepairForm({
                      ...repairForm,
                      description: event.target.value,
                    })
                  }
                />
              </label>

              <div className="repair-dates">
                <label>
                  Ngày bắt đầu
                  <input
                    type="date"
                    value={repairForm.startDate}
                    onChange={(event) =>
                      setRepairForm({
                        ...repairForm,
                        startDate: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Ngày kết thúc
                  <input
                    type="date"
                    value={repairForm.endDate}
                    onChange={(event) =>
                      setRepairForm({
                        ...repairForm,
                        endDate: event.target.value,
                      })
                    }
                  />
                </label>
              </div>

              <div className="repair-actions">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setEditing(null)}
                >
                  Hủy
                </button>

                <button type="submit" disabled={savingRepair}>
                  {savingRepair ? 'Đang lưu...' : 'Lưu bảo trì'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
