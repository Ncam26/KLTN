const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080/api';

async function requestApi(path, options = {}) {
  const token =
    localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({
    message: 'Máy chủ không trả về dữ liệu hợp lệ.',
  }));

  if (!response.ok) {
    const error = new Error(data.message || 'Có lỗi xảy ra. Vui lòng thử lại.');

    error.errors = data.errors || {};
    error.status = response.status;

    throw error;
  }

  return data;
}

export function registerUser(form) {
  return requestApi('/register', {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

export function loginUser(form) {
  return requestApi('/login', {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

export function sendForgotPasswordOtp(email) {
  return requestApi('/forgot-password/send-otp', {
    method: 'POST',
    body: JSON.stringify({
      email,
    }),
  });
}

export function verifyForgotPasswordOtp(email, otp) {
  return requestApi('/forgot-password/verify-otp', {
    method: 'POST',
    body: JSON.stringify({
      email,
      otp,
    }),
  });
}

export function resetForgottenPassword(email, password, passwordConfirmation) {
  return requestApi('/forgot-password/reset', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      password_confirmation: passwordConfirmation,
    }),
  });
}

export function getProfile() {
  return requestApi('/profile');
}

export function saveLogin(data, remember) {
  clearLogin();

  const storage = remember ? localStorage : sessionStorage;

  storage.setItem('auth_token', data.token);
  storage.setItem('auth_user', JSON.stringify(data.user));
}

export function getSavedUser() {
  const value =
    localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    clearLogin();
    return null;
  }
}

export function getSavedToken() {
  return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
}

export function clearLogin() {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('auth_user');

  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('auth_user');
}

export async function logoutUser() {
  try {
    if (getSavedToken()) {
      await requestApi('/logout', {
        method: 'POST',
      });
    }
  } finally {
    clearLogin();
  }
}
export function updateProfileUser(form) {
  return requestApi('/profile', {
    method: 'PUT',
    body: JSON.stringify(form),
  });
}

export function updateSavedUser(user) {
  if (localStorage.getItem('auth_token')) {
    localStorage.setItem('auth_user', JSON.stringify(user));

    return;
  }

  if (sessionStorage.getItem('auth_token')) {
    sessionStorage.setItem('auth_user', JSON.stringify(user));
  }
}
