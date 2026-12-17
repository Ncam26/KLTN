import { useEffect, useState } from 'react';
import { BellRing, Pencil, Save, UserRound, X } from 'lucide-react';
import { updateProfileUser } from '../../services/authApi';

export function Profile({ isUser, openAuth, user, onUserUpdated, showNotice }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [savingReminder, setSavingReminder] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  function firstError(field) {
    const error = errors[field];

    if (Array.isArray(error)) {
      return error[0];
    }

    return error || '';
  }

  function validateProfile() {
    const nextErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name = 'Họ và tên phải có ít nhất 2 ký tự.';
    }

    if (!/^0[0-9]{9}$/.test(phone)) {
      nextErrors.phone = 'Số điện thoại phải gồm 10 số và bắt đầu bằng số 0.';
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  async function saveProfile(event) {
    event.preventDefault();

    if (!validateProfile()) {
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const data = await updateProfileUser({
        name: name.trim(),
        phone,
        reminder_enabled: user.reminder_enabled ?? true,
      });

      onUserUpdated(data.user);
      setEditing(false);
      showNotice(data.message);
    } catch (error) {
      setErrors({
        ...error.errors,
        general: Object.keys(error.errors || {}).length === 0 ? error.message : null,
      });
    } finally {
      setSaving(false);
    }
  }

  function cancelEditing() {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setErrors({});
    setEditing(false);
  }

  async function toggleReminder() {
    if (!user) {
      return;
    }

    if (!user.phone) {
      showNotice('Vui lòng cập nhật số điện thoại trước.');

      setEditing(true);
      return;
    }

    setSavingReminder(true);

    try {
      const data = await updateProfileUser({
        name: user.name,
        phone: user.phone,
        reminder_enabled: !user.reminder_enabled,
      });

      onUserUpdated(data.user);

      showNotice(
        data.user.reminder_enabled
          ? 'Đã bật nhắc lịch tự động.'
          : 'Đã tắt nhắc lịch tự động.',
      );
    } catch (error) {
      showNotice(error.message || 'Không thể cập nhật nhắc lịch.');
    } finally {
      setSavingReminder(false);
    }
  }

  if (!isUser || !user) {
    return (
      <main className="page">
        <div className="page-title">
          <div>
            <p className="eyebrow green">TÀI KHOẢN</p>

            <h1>Thông tin cá nhân</h1>
          </div>
        </div>

        <section className="profile">
          <div className="profile-avatar">
            <UserRound size={31} />
          </div>

          <div className="profile-information">
            <h2>Khách chơi sân</h2>

            <p>Đăng nhập để xem và cập nhật thông tin tài khoản.</p>
          </div>

          <button type="button" onClick={openAuth}>
            Đăng nhập
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="page-title">
        <div>
          <p className="eyebrow green">TÀI KHOẢN</p>

          <h1>Thông tin cá nhân</h1>
        </div>
      </div>

      <section className="profile">
        <div className="profile-avatar">
          <UserRound size={31} />
        </div>

        <div className="profile-information">
          <h2>{user.name}</h2>

          <p>{user.email}</p>

          <p>
            {user.phone
              ? `Số điện thoại: ${user.phone}`
              : 'Chưa cập nhật số điện thoại'}
          </p>

          <span className="profile-role">
            {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
          </span>
        </div>

        <button
          type="button"
          className="edit-profile-button"
          onClick={() => setEditing(true)}
        >
          <Pencil size={16} />
          Chỉnh sửa
        </button>
      </section>

      {editing && (
        <section className="profile-edit-card">
          <div className="profile-edit-title">
            <div>
              <h2>Cập nhật thông tin</h2>

              <p>Bạn có thể thay đổi họ tên và số điện thoại.</p>
            </div>

            <button type="button" className="close-edit-button" onClick={cancelEditing}>
              <X size={18} />
            </button>
          </div>

          {errors.general && <div className="profile-error-box">{errors.general}</div>}

          <form onSubmit={saveProfile}>
            <label>
              Họ và tên
              <input
                value={name}
                className={errors.name ? 'input-invalid' : ''}
                onChange={(event) => {
                  setName(event.target.value);

                  setErrors((current) => ({
                    ...current,
                    name: null,
                  }));
                }}
              />
              {firstError('name') && (
                <small className="input-error">{firstError('name')}</small>
              )}
            </label>

            <label>
              Số điện thoại
              <input
                value={phone}
                inputMode="numeric"
                maxLength={10}
                placeholder="0912345678"
                className={errors.phone ? 'input-invalid' : ''}
                onChange={(event) => {
                  const value = event.target.value.replace(/[^0-9]/g, '');

                  setPhone(value);

                  setErrors((current) => ({
                    ...current,
                    phone: null,
                  }));
                }}
              />
              {firstError('phone') && (
                <small className="input-error">{firstError('phone')}</small>
              )}
            </label>

            <label>
              Email
              <input value={user.email} disabled />
              <small className="profile-note">
                Email dùng để đăng nhập nên không thể thay đổi tại đây.
              </small>
            </label>

            <div className="profile-edit-actions">
              <button
                type="button"
                className="cancel-profile-button"
                onClick={cancelEditing}
              >
                <X size={16} />
                Hủy
              </button>

              <button type="submit" className="save-profile-button" disabled={saving}>
                <Save size={16} />

                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="reminder-card">
        <BellRing size={22} />

        <div>
          <h3>Nhắc lịch tự động</h3>

          <p>Hệ thống sẽ gửi thông báo trước giờ chơi qua email.</p>
        </div>

        <button
          type="button"
          className={`reminder-toggle ${user.reminder_enabled ? 'active' : ''}`}
          disabled={savingReminder}
          onClick={toggleReminder}
        >
          {savingReminder
            ? 'Đang lưu...'
            : user.reminder_enabled
              ? 'Đang bật'
              : 'Đang tắt'}
        </button>
      </section>
    </main>
  );
}
