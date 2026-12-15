import { getSavedToken } from './authApi';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getSavedToken()}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({
    message: 'Máy chủ không trả về dữ liệu hợp lệ.',
  }));

  if (!response.ok) {
    const error = new Error(data.message || 'Không thể kết nối đến Laravel.');

    error.status = response.status;
    error.errors = data.errors || {};

    throw error;
  }

  return data;
}

export function getAdminBookings(status = '') {
  const query = status ? `?status=${status}` : '';

  return request(`/admin/bookings${query}`);
}

export function getBookingDetail(id) {
  return request(`/admin/bookings/${id}`);
}

export function processBooking(id, payload) {
  return request(`/admin/bookings/${id}/process`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}
