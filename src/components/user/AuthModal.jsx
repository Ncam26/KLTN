import { useEffect, useState } from 'react';
import { X, Zap } from 'lucide-react';
import {
  loginUser,
  registerUser,
  resetForgottenPassword,
  saveLogin,
  sendForgotPasswordOtp,
  verifyForgotPasswordOtp,
} from '../../services/authApi';

const emptyForm = {
  name: '',
  phone: '',
  email: '',
  password: '',
  password_confirmation: '',
};

export function AuthModal({ mode, setMode, login, close, showNotice }) {
  const [form, setForm] = useState(emptyForm);
  const [forgotStep, setForgotStep] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setCountdown((current) => current - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [countdown]);

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setErrors((current) => ({
      ...current,
      [name]: null,
      general: null,
    }));
  }

  function firstError(name) {
    const error = errors[name];

    if (Array.isArray(error)) {
      return error[0];
    }

    return error || '';
  }

  function showRequestError(error) {
    const serverErrors = error.errors || {};

    setErrors({
      ...serverErrors,
      general: Object.keys(serverErrors).length === 0 ? error.message : null,
    });
  }

  function validateAuthForm() {
    const nextErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const passwordHasLetter = /[A-Za-z]/;
    const passwordHasNumber = /[0-9]/;

    if (mode === 'register') {
      if (form.name.trim().length < 2) {
        nextErrors.name = 'Họ và tên phải có ít nhất 2 ký tự.';
      }

      if (!/^0[0-9]{9}$/.test(form.phone)) {
        nextErrors.phone = 'Số điện thoại phải gồm 10 số và bắt đầu bằng số 0.';
      }
    }

    if (!emailPattern.test(form.email)) {
      nextErrors.email = 'Email không đúng định dạng.';
    }

    if (!form.password) {
      nextErrors.password = 'Vui lòng nhập mật khẩu.';
    }

    if (mode === 'register') {
      if (form.password.length < 8) {
        nextErrors.password = 'Mật khẩu phải có ít nhất 8 ký tự.';
      } else if (
        !passwordHasLetter.test(form.password) ||
        !passwordHasNumber.test(form.password)
      ) {
        nextErrors.password = 'Mật khẩu phải có cả chữ và số.';
      }

      if (form.password_confirmation !== form.password) {
        nextErrors.password_confirmation = 'Mật khẩu nhập lại không khớp.';
      }

      if (!acceptedTerms) {
        nextErrors.terms = 'Bạn phải đồng ý với điều khoản sử dụng.';
      }
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();

    if (!validateAuthForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      if (mode === 'register') {
        const data = await registerUser({
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          password: form.password,
          password_confirmation: form.password_confirmation,
        });

        showNotice(data.message);

        setForm((current) => ({
          ...emptyForm,
          email: current.email,
        }));

        setAcceptedTerms(false);
        setMode('login');
      } else {
        const data = await loginUser({
          email: form.email.trim(),
          password: form.password,
        });

        saveLogin(data, remember);
        login(data.user);
      }
    } catch (error) {
      showRequestError(error);
    } finally {
      setLoading(false);
    }
  }

  function openForgotPassword() {
    setForgotEmail(form.email);
    setForgotStep('email');
    setErrors({});
  }

  function backToLogin() {
    setForgotStep('');
    setMode('login');
    setErrors({});
    setOtp('');
    setNewPassword('');
    setNewPasswordConfirmation('');
  }

  async function handleSendOtp(event) {
    event?.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)) {
      setErrors({
        email: 'Vui lòng nhập một địa chỉ email hợp lệ.',
      });
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const data = await sendForgotPasswordOtp(forgotEmail.trim());

      setForgotStep('otp');
      setCountdown(data.retry_after || 60);
      showNotice(data.message);
    } catch (error) {
      showRequestError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();

    if (!/^[0-9]{6}$/.test(otp)) {
      setErrors({
        otp: 'Mã xác nhận phải gồm đúng 6 số.',
      });
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const data = await verifyForgotPasswordOtp(forgotEmail.trim(), otp);

      setForgotStep('reset');
      showNotice(data.message);
    } catch (error) {
      showRequestError(error);
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();

    const nextErrors = {};

    if (newPassword.length < 8) {
      nextErrors.password = 'Mật khẩu phải có ít nhất 8 ký tự.';
    } else if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      nextErrors.password = 'Mật khẩu phải có cả chữ và số.';
    }

    if (newPassword !== newPasswordConfirmation) {
      nextErrors.password_confirmation = 'Mật khẩu nhập lại không khớp.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const data = await resetForgottenPassword(
        forgotEmail.trim(),
        newPassword,
        newPasswordConfirmation,
      );

      showNotice(data.message);
      backToLogin();

      setForm((current) => ({
        ...current,
        email: forgotEmail.trim(),
        password: '',
      }));
    } catch (error) {
      showRequestError(error);
    } finally {
      setLoading(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setForgotStep('');
    setErrors({});
  }

  function renderError(name) {
    const message = firstError(name);

    if (!message) {
      return null;
    }

    return <small className="input-error">{message}</small>;
  }

  function renderForgotPassword() {
    if (forgotStep === 'email') {
      return (
        <form onSubmit={handleSendOtp}>
          <button type="button" className="back-login" onClick={backToLogin}>
            ← Quay lại đăng nhập
          </button>

          <h2>Quên mật khẩu?</h2>

          <p>Nhập Gmail đã đăng ký để nhận mã xác nhận.</p>

          {errors.general && <div className="auth-error-box">{errors.general}</div>}

          <label className="auth-field">
            Gmail
            <input
              type="email"
              value={forgotEmail}
              placeholder="email@gmail.com"
              className={errors.email ? 'input-invalid' : ''}
              onChange={(event) => {
                setForgotEmail(event.target.value);
                setErrors({});
              }}
            />
            {renderError('email')}
          </label>

          <button type="submit" className="submit" disabled={loading}>
            {loading ? 'Đang gửi mã...' : 'Gửi mã xác nhận'}
          </button>
        </form>
      );
    }

    if (forgotStep === 'otp') {
      return (
        <form onSubmit={handleVerifyOtp}>
          <button
            type="button"
            className="back-login"
            onClick={() => {
              setForgotStep('email');
              setErrors({});
            }}
          >
            ← Đổi Gmail
          </button>

          <h2>Nhập mã xác nhận</h2>

          <p>
            Mã OTP đã được gửi đến <strong>{forgotEmail}</strong>.
          </p>

          {errors.general && <div className="auth-error-box">{errors.general}</div>}

          <label className="auth-field">
            Mã OTP gồm 6 số
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              placeholder="000000"
              className={`otp-input ${errors.otp ? 'input-invalid' : ''}`}
              onChange={(event) => {
                const value = event.target.value.replace(/[^0-9]/g, '');

                setOtp(value);
                setErrors({});
              }}
            />
            {renderError('otp')}
          </label>

          <button type="submit" className="submit" disabled={loading}>
            {loading ? 'Đang kiểm tra...' : 'Xác nhận mã OTP'}
          </button>

          <button
            type="button"
            className="resend-otp"
            disabled={loading || countdown > 0}
            onClick={() => handleSendOtp()}
          >
            {countdown > 0 ? `Gửi lại mã sau ${countdown} giây` : 'Gửi lại mã OTP'}
          </button>
        </form>
      );
    }

    return (
      <form onSubmit={handleResetPassword}>
        <button type="button" className="back-login" onClick={backToLogin}>
          ← Quay lại đăng nhập
        </button>

        <h2>Tạo mật khẩu mới</h2>

        <p>Gmail đã được xác nhận. Hãy nhập mật khẩu mới.</p>

        {errors.general && <div className="auth-error-box">{errors.general}</div>}

        <label className="auth-field">
          Mật khẩu mới
          <div className="password">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              placeholder="Tối thiểu 8 ký tự"
              className={errors.password ? 'input-invalid' : ''}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setErrors({});
              }}
            />

            <button type="button" onClick={() => setShowNewPassword(!showNewPassword)}>
              {showNewPassword ? 'Ẩn' : 'Hiện'}
            </button>
          </div>
          {renderError('password')}
        </label>

        <label className="auth-field">
          Nhập lại mật khẩu mới
          <input
            type={showNewPassword ? 'text' : 'password'}
            value={newPasswordConfirmation}
            placeholder="Nhập lại mật khẩu"
            className={errors.password_confirmation ? 'input-invalid' : ''}
            onChange={(event) => {
              setNewPasswordConfirmation(event.target.value);
              setErrors({});
            }}
          />
          {renderError('password_confirmation')}
        </label>

        <button type="submit" className="submit" disabled={loading}>
          {loading ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu'}
        </button>
      </form>
    );
  }

  return (
    <div className="overlay">
      <section className="auth-modal" role="dialog" aria-modal="true">
        <button type="button" className="close" onClick={close} aria-label="Đóng">
          <X size={18} />
        </button>

        <div className="auth-art">
          <span>
            <Zap size={21} fill="currentColor" />
          </span>

          <p>WELCOME TO</p>
          <h2>SÂN MINH TIẾN</h2>

          <div className="auth-ball">✦</div>

          <small>Đặt sân dễ hơn mỗi ngày</small>
        </div>

        <div className="auth-form">
          {forgotStep ? (
            renderForgotPassword()
          ) : (
            <>
              <div className="auth-tabs">
                <button
                  type="button"
                  className={mode === 'login' ? 'selected' : ''}
                  onClick={() => changeMode('login')}
                >
                  Đăng nhập
                </button>

                <button
                  type="button"
                  className={mode === 'register' ? 'selected' : ''}
                  onClick={() => changeMode('register')}
                >
                  Đăng ký
                </button>
              </div>

              <h2>{mode === 'login' ? 'Chào mừng trở lại!' : 'Tạo tài khoản mới'}</h2>

              <p>
                {mode === 'login'
                  ? 'Đăng nhập để tiếp tục đặt sân.'
                  : 'Đăng ký tài khoản người dùng mới.'}
              </p>

              <form onSubmit={handleAuthSubmit}>
                {errors.general && (
                  <div className="auth-error-box">{errors.general}</div>
                )}

                {mode === 'register' && (
                  <>
                    <label className="auth-field">
                      Họ và tên
                      <input
                        name="name"
                        value={form.name}
                        placeholder="Nguyễn Văn A"
                        className={errors.name ? 'input-invalid' : ''}
                        onChange={updateForm}
                      />
                      {renderError('name')}
                    </label>

                    <label className="auth-field">
                      Số điện thoại
                      <input
                        name="phone"
                        value={form.phone}
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="0912345678"
                        className={errors.phone ? 'input-invalid' : ''}
                        onChange={(event) => {
                          const value = event.target.value.replace(/[^0-9]/g, '');

                          updateForm({
                            target: {
                              name: 'phone',
                              value,
                            },
                          });
                        }}
                      />
                      {renderError('phone')}
                    </label>
                  </>
                )}

                <label className="auth-field">
                  Email
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    placeholder="email@gmail.com"
                    className={errors.email ? 'input-invalid' : ''}
                    onChange={updateForm}
                  />
                  {renderError('email')}
                </label>

                <label className="auth-field">
                  Mật khẩu
                  <div className="password">
                    <input
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      placeholder={
                        mode === 'register'
                          ? 'Ít nhất 8 ký tự, có chữ và số'
                          : 'Nhập mật khẩu'
                      }
                      className={errors.password ? 'input-invalid' : ''}
                      onChange={updateForm}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? 'Ẩn' : 'Hiện'}
                    </button>
                  </div>
                  {renderError('password')}
                </label>

                {mode === 'register' && (
                  <label className="auth-field">
                    Nhập lại mật khẩu
                    <input
                      name="password_confirmation"
                      type={showPassword ? 'text' : 'password'}
                      value={form.password_confirmation}
                      placeholder="Nhập lại mật khẩu"
                      className={errors.password_confirmation ? 'input-invalid' : ''}
                      onChange={updateForm}
                    />
                    {renderError('password_confirmation')}
                  </label>
                )}

                {mode === 'login' && (
                  <div className="form-options">
                    <label>
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(event) => setRemember(event.target.checked)}
                      />
                      Ghi nhớ tôi
                    </label>

                    <button
                      type="button"
                      className="forgot-button"
                      onClick={openForgotPassword}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                )}

                {mode === 'register' && (
                  <>
                    <label className="terms">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(event) => {
                          setAcceptedTerms(event.target.checked);

                          setErrors((current) => ({
                            ...current,
                            terms: null,
                          }));
                        }}
                      />
                      Tôi đồng ý với điều khoản sử dụng
                    </label>

                    {renderError('terms')}
                  </>
                )}

                <button type="submit" className="submit" disabled={loading}>
                  {loading
                    ? 'Đang xử lý...'
                    : mode === 'login'
                      ? 'Đăng nhập'
                      : 'Tạo tài khoản'}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
