import { getSavedToken } from './authApi';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080/api';

async function requestApi(path, options = {}) {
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
    const error = new Error(data.message || 'Không thể kết nối Laravel.');

    error.status = response.status;
    error.errors = data.errors || {};

    throw error;
  }

  return data;
}

function periodQuery(startDate, endDate) {
  return new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  }).toString();
}

export function getDashboard() {
  return requestApi('/admin/dashboard');
}

export function getCustomers(search = '', status = '') {
  const query = new URLSearchParams();

  if (search.trim()) {
    query.set('search', search.trim());
  }

  if (status) {
    query.set('status', status);
  }

  const queryString = query.toString();

  return requestApi(`/admin/customers${queryString ? `?${queryString}` : ''}`);
}

export function getCustomerDetail(id) {
  return requestApi(`/admin/customers/${id}`);
}

export function changeCustomerStatus(id, status) {
  return requestApi(`/admin/customers/${id}/status`, {
    method: 'PUT',
    body: JSON.stringify({
      status,
    }),
  });
}

export async function getReports(startDate, endDate) {
  const query = periodQuery(startDate, endDate);

  const [summary, revenue, courts, peakHours] = await Promise.all([
    requestApi(`/admin/reports/summary?${query}`),

    requestApi(`/admin/reports/revenue?${query}`),

    requestApi(`/admin/reports/courts?${query}`),

    requestApi(`/admin/reports/peak-hours?${query}`),
  ]);

  return {
    summary: summary.summary,
    revenue: revenue.items,
    courts: courts.items,
    peakHours: peakHours.items,
  };
}

export async function exportReport(startDate, endDate) {
  const query = periodQuery(startDate, endDate);

  const response = await fetch(`${API_URL}/admin/reports/export?${query}`, {
    headers: {
      Accept: 'text/csv',
      Authorization: `Bearer ${getSavedToken()}`,
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new Error(data.message || 'Không thể xuất báo cáo.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;
  link.download = `bao-cao-${startDate}-${endDate}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}
