import { History, Pencil, Plus, Power, Search, Wrench, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EQUIPMENT_REASONS } from '../../data';
import { equipmentStatusClass, formatDate, formatMoney, today } from '../../utils';
import {
  completeRepair,
  createEquipment,
  getEquipment,
  getRepairHistory,
  repairEquipment,
  retireEquipment,
  updateEquipment,
} from '../../services/equipmentApi';

const categories = [
  'Gắn sân',
  'Chiếu sáng',
  'Cho thuê',
  'Cơ sở',
  'Cơ sở vật chất',
  'Điện - nước',
  'Khác',
];

const emptyAssetForm = {
  name: '',
  code: '',
  courtId: '',
  category: 'Gắn sân',
  purchaseDate: '',
  note: '',
  status: 'Tốt',
};

const emptyRepairForm = {
  reason: '',
  description: '',
  startDate: today(),
  endDate: today(),
  estimatedCost: '',
  technician: '',
  blocksCourt: false,
};

export function AdminEquipment({
  courts,
  equipment,
  saveEquipment,
  reloadCourts,
  showNotice,
}) {
  const [search, setSearch] = useState('');
  const [courtFilter, setCourtFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [dialog, setDialog] = useState('');
  const [selected, setSelected] = useState(null);

  const [assetForm, setAssetForm] = useState(emptyAssetForm);

  const [repairForm, setRepairForm] = useState(emptyRepairForm);

  const [completeForm, setCompleteForm] = useState({
    actualCost: '',
    completionNote: '',
  });

  const [history, setHistory] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const visibleEquipment = useMemo(() => {
    return equipment.filter((item) => {
      const keyword = `${item.name} ${item.code}`.toLowerCase();

      const matchesSearch = keyword.includes(search.toLowerCase());

      const matchesCourt =
        courtFilter === 'all' || String(item.courtId || '') === courtFilter;

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'inactive' ? !item.isActive : item.status === statusFilter);

      return matchesSearch && matchesCourt && matchesStatus;
    });
  }, [equipment, search, courtFilter, statusFilter]);

  function courtName(item) {
    if (item.court?.name) {
      return item.court.name;
    }

    return courts.find((court) => court.id === item.courtId)?.name || 'Khu vực chung';
  }

  function firstError(name) {
    const error = errors[name];

    if (Array.isArray(error)) {
      return error[0];
    }

    return error || '';
  }

  function showError(error) {
    let message = error.message;

    if (error.status === 409 && error.data?.affected_count) {
      message += ` Có ${error.data.affected_count} lịch đặt bị ảnh hưởng.`;
    }

    setErrors({
      ...error.errors,
      general: Object.keys(error.errors || {}).length === 0 ? message : null,
    });
  }

  async function refreshEquipment() {
    const data = await getEquipment();
    saveEquipment(data);
  }

  function closeDialog() {
    setDialog('');
    setSelected(null);
    setErrors({});
    setLoading(false);
  }

  function openAdd() {
    setSelected(null);
    setAssetForm(emptyAssetForm);
    setErrors({});
    setDialog('asset');
  }

  function openEdit(item) {
    setSelected(item);

    setAssetForm({
      name: item.name,
      code: item.code,
      courtId: item.courtId || '',
      category: item.category,
      purchaseDate: item.purchaseDate || '',
      note: item.note || '',
      status: item.status,
    });

    setErrors({});
    setDialog('asset');
  }

  function openRepair(item) {
    setSelected(item);

    setRepairForm({
      reason: item.ticket?.reason || '',

      description: item.ticket?.description || '',

      startDate: item.ticket?.startDate || today(),

      endDate: item.ticket?.endDate || today(),

      estimatedCost: item.ticket?.estimatedCost || '',

      technician: item.ticket?.technician || '',

      blocksCourt: item.ticket?.blocksCourt || false,
    });

    setErrors({});
    setDialog('repair');
  }

  function openComplete(item) {
    setSelected(item);

    setCompleteForm({
      actualCost: '',
      completionNote: '',
    });

    setErrors({});
    setDialog('complete');
  }

  async function openHistory(item) {
    setSelected(item);
    setHistory([]);
    setDialog('history');
    setLoading(true);

    try {
      const data = await getRepairHistory(item.id);

      setHistory(data.tickets);
    } catch (error) {
      showNotice(error.message);
      closeDialog();
    } finally {
      setLoading(false);
    }
  }

  function updateAssetForm(event) {
    const { name, value } = event.target;

    setAssetForm((current) => ({
      ...current,
      [name]: value,
    }));

    setErrors((current) => ({
      ...current,
      [name]: null,
      general: null,
    }));
  }

  function validateAsset() {
    const nextErrors = {};

    if (!assetForm.name.trim()) {
      nextErrors.name = 'Vui lòng nhập tên thiết bị.';
    }

    if (!assetForm.code.trim()) {
      nextErrors.code = 'Vui lòng nhập mã thiết bị.';
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  async function saveAsset(event) {
    event.preventDefault();

    if (!validateAsset()) {
      return;
    }

    const requestData = {
      name: assetForm.name.trim(),
      code: assetForm.code.trim().toUpperCase(),
      court_id: assetForm.courtId ? Number(assetForm.courtId) : null,
      category: assetForm.category,
      purchase_date: assetForm.purchaseDate || null,
      note: assetForm.note.trim() || null,
    };

    setLoading(true);
    setErrors({});

    try {
      let data;

      if (selected) {
        const updateData = {
          ...requestData,
        };

        if (selected.status !== 'Đang sửa') {
          updateData.status = assetForm.status;
        }

        data = await updateEquipment(selected.id, updateData);
      } else {
        data = await createEquipment(requestData);
      }

      await refreshEquipment();
      await reloadCourts();
      showNotice(data.message);
      closeDialog();
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }

  async function saveRepair(event) {
    event.preventDefault();

    const nextErrors = {};

    if (!repairForm.reason) {
      nextErrors.reason = 'Vui lòng chọn lý do hỏng.';
    }

    if (!repairForm.startDate) {
      nextErrors.start_date = 'Vui lòng chọn ngày bắt đầu.';
    }

    if (!repairForm.endDate) {
      nextErrors.end_date = 'Vui lòng chọn ngày dự kiến xong.';
    }

    if (repairForm.endDate < repairForm.startDate) {
      nextErrors.end_date = 'Ngày dự kiến xong không hợp lệ.';
    }

    if (repairForm.blocksCourt && !selected.courtId) {
      nextErrors.blocks_court = 'Thiết bị chưa được gán sân.';
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const data = await repairEquipment(selected.id, {
        reason: repairForm.reason,
        description: repairForm.description || null,
        start_date: repairForm.startDate,
        end_date: repairForm.endDate,
        estimated_cost: repairForm.estimatedCost ? Number(repairForm.estimatedCost) : 0,
        technician: repairForm.technician || null,
        blocks_court: repairForm.blocksCourt,
      });

      await refreshEquipment();
      await reloadCourts();

      showNotice(data.message);
      closeDialog();
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }

  async function finishRepair(event) {
    event.preventDefault();

    setLoading(true);
    setErrors({});

    try {
      const data = await completeRepair(selected.id, {
        actual_cost:
          completeForm.actualCost === '' ? null : Number(completeForm.actualCost),

        completion_note: completeForm.completionNote || null,
      });

      await refreshEquipment();
      await reloadCourts();

      showNotice(data.message);
      closeDialog();
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRetire(item) {
    const accepted = window.confirm(`Ngừng sử dụng thiết bị ${item.name}?`);

    if (!accepted) {
      return;
    }

    try {
      const data = await retireEquipment(item.id);

      await refreshEquipment();
      showNotice(data.message);
    } catch (error) {
      showNotice(error.message);
    }
  }

  return (
    <section>
      <div className="admin-heading">
        <div>
          <p className="eyebrow green">SỬA CHỮA THIẾT BỊ</p>

          <h2>Tài sản và phiếu sửa</h2>
        </div>

        <button type="button" onClick={openAdd}>
          <Plus size={16} />
          Thêm thiết bị
        </button>
      </div>

      <p className="repair-intro admin-hint">
        Chỉ khóa sân khi thiết bị hỏng làm sân không thể hoạt động. Phiếu hoàn tất vẫn
        được giữ trong lịch sử.
      </p>

      <div className="equipment-toolbar">
        <label className="equipment-search">
          <Search size={16} />

          <input
            value={search}
            placeholder="Tìm tên hoặc mã thiết bị"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <select
          className="filter-select"
          value={courtFilter}
          onChange={(event) => setCourtFilter(event.target.value)}
        >
          <option value="all">Tất cả sân</option>

          {courts.map((court) => (
            <option key={court.id} value={court.id}>
              {court.code ? `${court.code} - ${court.name}` : court.name}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="Tốt">Tốt</option>
          <option value="Cần bảo dưỡng">Cần bảo dưỡng</option>
          <option value="Hỏng">Hỏng</option>
          <option value="Đang sửa">Đang sửa</option>
          <option value="inactive">Ngừng sử dụng</option>
        </select>
      </div>

      <div className="equipment-summary">
        <span>
          Tổng thiết bị
          <b>{equipment.length}</b>
        </span>

        <span>
          Đang sửa
          <b>{equipment.filter((item) => item.status === 'Đang sửa').length}</b>
        </span>

        <span>
          Hỏng / bảo dưỡng
          <b>
            {
              equipment.filter((item) =>
                ['Hỏng', 'Cần bảo dưỡng'].includes(item.status),
              ).length
            }
          </b>
        </span>
      </div>

      <div className="admin-table equipment-table">
        {visibleEquipment.map((item) => (
          <article key={item.id} className={!item.isActive ? 'equipment-inactive' : ''}>
            <div>
              <b>
                {item.name}
                <small>{item.code}</small>
              </b>

              <p>
                {courtName(item)}
                {' · '}
                {item.category}
              </p>

              {item.ticket && (
                <p className="repair-meta">
                  {item.ticket.reason}
                  {' · '}
                  {formatDate(item.ticket.startDate)}
                  {' – '}
                  {formatDate(item.ticket.endDate)}

                  {item.ticket.estimatedCost
                    ? ` · ${formatMoney(item.ticket.estimatedCost)}`
                    : ''}
                </p>
              )}
            </div>

            <span
              className={
                !item.isActive ? 'inactive-status' : equipmentStatusClass(item.status)
              }
            >
              {item.isActive ? item.status : 'Ngừng sử dụng'}
            </span>

            <div className="equipment-actions">
              <button type="button" onClick={() => openEdit(item)}>
                <Pencil size={14} />
                Sửa
              </button>

              <button type="button" onClick={() => openHistory(item)}>
                <History size={14} />
                Lịch sử
              </button>

              {item.isActive && item.status !== 'Đang sửa' && (
                <button type="button" onClick={() => openRepair(item)}>
                  <Wrench size={14} />
                  Báo hỏng
                </button>
              )}

              {item.isActive && item.status === 'Đang sửa' && (
                <>
                  <button type="button" onClick={() => openRepair(item)}>
                    <Wrench size={14} />
                    Sửa phiếu
                  </button>

                  <button
                    type="button"
                    className="complete-button"
                    onClick={() => openComplete(item)}
                  >
                    Hoàn tất
                  </button>
                </>
              )}

              {item.isActive && item.status !== 'Đang sửa' && (
                <button
                  type="button"
                  className="retire-button"
                  onClick={() => handleRetire(item)}
                >
                  <Power size={14} />
                </button>
              )}
            </div>
          </article>
        ))}

        {visibleEquipment.length === 0 && (
          <div className="equipment-empty">Không tìm thấy thiết bị phù hợp.</div>
        )}
      </div>

      {dialog === 'asset' && (
        <div className="overlay" onClick={closeDialog}>
          <section
            className="equipment-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="close" type="button" onClick={closeDialog}>
              <X size={18} />
            </button>

            <p className="eyebrow green">
              {selected ? 'CHỈNH SỬA THIẾT BỊ' : 'THÊM THIẾT BỊ'}
            </p>

            <h2>{selected ? selected.name : 'Thiết bị mới'}</h2>

            {errors.general && <div className="equipment-error">{errors.general}</div>}

            <form onSubmit={saveAsset}>
              <div className="equipment-form-row">
                <label>
                  Tên thiết bị
                  <input
                    name="name"
                    value={assetForm.name}
                    onChange={updateAssetForm}
                  />
                  {firstError('name') && (
                    <small className="input-error">{firstError('name')}</small>
                  )}
                </label>

                <label>
                  Mã thiết bị
                  <input
                    name="code"
                    value={assetForm.code}
                    placeholder="NET-S01-01"
                    onChange={updateAssetForm}
                  />
                  {firstError('code') && (
                    <small className="input-error">{firstError('code')}</small>
                  )}
                </label>
              </div>

              <div className="equipment-form-row">
                <label>
                  Loại thiết bị
                  <select
                    name="category"
                    value={assetForm.category}
                    onChange={updateAssetForm}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Sân sử dụng
                  <select
                    name="courtId"
                    value={assetForm.courtId}
                    onChange={updateAssetForm}
                  >
                    <option value="">Khu vực chung</option>

                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.code ? `${court.code} - ${court.name}` : court.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Ngày mua
                <input
                  name="purchaseDate"
                  type="date"
                  max={today()}
                  value={assetForm.purchaseDate}
                  onChange={updateAssetForm}
                />
              </label>

              {selected && (
                <label>
                  Tình trạng
                  <select
                    name="status"
                    value={assetForm.status}
                    disabled={selected.status === 'Đang sửa'}
                    onChange={updateAssetForm}
                  >
                    <option value="Tốt">Tốt</option>
                    <option value="Cần bảo dưỡng">Cần bảo dưỡng</option>
                    <option value="Hỏng">Hỏng</option>
                    <option value="Đang sửa">Đang sửa</option>
                  </select>
                </label>
              )}

              <label>
                Ghi chú
                <textarea
                  name="note"
                  rows={3}
                  value={assetForm.note}
                  onChange={updateAssetForm}
                />
              </label>

              <div className="equipment-form-actions">
                <button type="button" className="ghost" onClick={closeDialog}>
                  Hủy
                </button>

                <button type="submit" disabled={loading}>
                  {loading ? 'Đang lưu...' : 'Lưu thiết bị'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {dialog === 'repair' && (
        <div className="overlay" onClick={closeDialog}>
          <section
            className="equipment-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="close" type="button" onClick={closeDialog}>
              <X size={18} />
            </button>

            <p className="eyebrow green">PHIẾU SỬA THIẾT BỊ</p>

            <h2>{selected.name}</h2>

            <p className="repair-intro">
              {courtName(selected)}
              {' · '}
              {selected.code}
            </p>

            {errors.general && <div className="equipment-error">{errors.general}</div>}

            <form onSubmit={saveRepair}>
              <label>
                Lý do hỏng
                <select
                  value={repairForm.reason}
                  onChange={(event) =>
                    setRepairForm({
                      ...repairForm,
                      reason: event.target.value,
                    })
                  }
                >
                  <option value="" disabled>
                    -- Chọn tình trạng hư hỏng --
                  </option>

                  {EQUIPMENT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Mô tả và hướng xử lý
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

              <div className="equipment-form-row">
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
                  Ngày dự kiến xong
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
                  {firstError('end_date') && (
                    <small className="input-error">{firstError('end_date')}</small>
                  )}
                </label>
              </div>

              <div className="equipment-form-row">
                <label>
                  Người sửa
                  <input
                    value={repairForm.technician}
                    onChange={(event) =>
                      setRepairForm({
                        ...repairForm,
                        technician: event.target.value,
                      })
                    }
                  />
                </label>

                <label>
                  Chi phí dự kiến
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={repairForm.estimatedCost}
                    onChange={(event) =>
                      setRepairForm({
                        ...repairForm,
                        estimatedCost: event.target.value,
                      })
                    }
                  />
                </label>
              </div>

              <label className="equipment-checkbox">
                <input
                  type="checkbox"
                  checked={repairForm.blocksCourt}
                  disabled={!selected.courtId}
                  onChange={(event) =>
                    setRepairForm({
                      ...repairForm,
                      blocksCourt: event.target.checked,
                    })
                  }
                />
                Ảnh hưởng khả năng chơi — khóa sân trong thời gian sửa
              </label>

              {firstError('blocks_court') && (
                <small className="input-error">{firstError('blocks_court')}</small>
              )}

              <div className="equipment-form-actions">
                <button type="button" className="ghost" onClick={closeDialog}>
                  Hủy
                </button>

                <button type="submit" disabled={loading}>
                  {loading ? 'Đang lưu...' : 'Lưu phiếu sửa'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {dialog === 'complete' && (
        <div className="overlay" onClick={closeDialog}>
          <section
            className="equipment-modal small"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="close" type="button" onClick={closeDialog}>
              <X size={18} />
            </button>

            <p className="eyebrow green">HOÀN TẤT SỬA CHỮA</p>

            <h2>{selected.name}</h2>

            {errors.general && <div className="equipment-error">{errors.general}</div>}

            <form onSubmit={finishRepair}>
              <label>
                Chi phí thực tế
                <input
                  type="number"
                  min="0"
                  step="1000"
                    required
                    value={completeForm.actualCost}
                  onChange={(event) =>
                    setCompleteForm({
                      ...completeForm,
                      actualCost: event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Kết quả sửa chữa
                <textarea
                  rows={3}
                  value={completeForm.completionNote}
                  onChange={(event) =>
                    setCompleteForm({
                      ...completeForm,
                      completionNote: event.target.value,
                    })
                  }
                  placeholder="Ví dụ: Đã thay bóng đèn và kiểm tra hoạt động ổn định."
                />
              </label>

              <div className="equipment-form-actions">
                <button type="button" className="ghost" onClick={closeDialog}>
                  Hủy
                </button>

                <button type="submit" disabled={loading}>
                  {loading ? 'Đang hoàn tất...' : 'Xác nhận hoàn tất'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {dialog === 'history' && (
        <div className="overlay" onClick={closeDialog}>
          <section
            className="equipment-modal history-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="close" type="button" onClick={closeDialog}>
              <X size={18} />
            </button>

            <p className="eyebrow green">LỊCH SỬ SỬA CHỮA</p>

            <h2>{selected.name}</h2>

            {loading ? (
              <div className="equipment-empty">Đang tải lịch sử...</div>
            ) : history.length === 0 ? (
              <div className="equipment-empty">Thiết bị chưa có lịch sử sửa chữa.</div>
            ) : (
              <div className="repair-history">
                {history.map((ticket) => (
                  <article key={ticket.id}>
                    <div>
                      <b>{ticket.reason}</b>

                      <span
                        className={
                          ticket.status === 'completed' ? 'success' : 'maintenance'
                        }
                      >
                        {ticket.status === 'completed' ? 'Đã hoàn tất' : 'Đang sửa'}
                      </span>
                    </div>

                    <p>
                      {formatDate(ticket.startDate)}
                      {' – '}
                      {formatDate(ticket.endDate)}
                    </p>

                    <p>Người sửa: {ticket.technician || 'Chưa cập nhật'}</p>

                    <p>
                      Dự kiến: {formatMoney(ticket.estimatedCost)}
                      {' · '}
                      Thực tế:{' '}
                      {ticket.actualCost === null
                        ? 'Chưa có'
                        : formatMoney(ticket.actualCost)}
                    </p>

                    {ticket.description && <small>{ticket.description}</small>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
