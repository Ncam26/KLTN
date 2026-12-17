const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080/api';

function getToken() {
  return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
}

async function requestApi(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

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

export function normalizeCourt(court) {
  return {
    ...court,
    price: Number(court.price || 0),
    rating: Number(court.rating || 0),

    openingTime: (court.opening_time || '06:00').slice(0, 5),

    closingTime: (court.closing_time || '22:00').slice(0, 5),

    amenities: court.amenities || [],

    maintenanceSource: court.maintenance_source || null,

    maintenance: court.maintenance_reason
      ? {
          reason: court.maintenance_reason,
          description: court.maintenance_description || '',
          startDate: court.maintenance_start,
          endDate: court.maintenance_end,
        }
      : null,
  };
}

export async function getCourts(filters = {}) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== '' && value != null),
  );
  const data = await requestApi(`/courts?${query}`);

  return data.map(normalizeCourt);
}

export function cancelMyBooking(id) {
  return requestApi(`/bookings/${id}/cancel`, { method: 'PUT' });
}

export { requestApi };

export async function createCourt(formData) {
  const data = await requestApi('/admin/courts', {
    method: 'POST',
    body: formData,
  });

  return {
    ...data,
    court: normalizeCourt(data.court),
  };
}

export async function maintenanceCourt(courtId, form) {
  const data = await requestApi(`/admin/courts/${courtId}/maintenance`, {
    method: 'PUT',
    body: JSON.stringify({
      reason: form.reason,
      description: form.description,
      start_date: form.startDate,
      end_date: form.endDate,
    }),
  });

  return {
    ...data,
    court: normalizeCourt(data.court),
  };
}

export async function reopenCourt(courtId) {
  const data = await requestApi(`/admin/courts/${courtId}/reopen`, {
    method: 'PUT',
  });

  return {
    ...data,
    court: normalizeCourt(data.court),
  };
}

export function getAvailableTimes(courtId, date) {
  const query = new URLSearchParams({
    court_id: courtId,
    date,
  });

  return requestApi(`/bookings/available-times?${query}`);
}

export function getWeatherRecommendation(courtId, date, duration) {
  const query = new URLSearchParams({
    court_id: courtId,
    date,
    duration,
  });

  return requestApi(`/weather/recommendation?${query}`);
}

export function sendBookingChat(payload, signal) {
  return requestApi('/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}

export async function updateCourtLocation(courtId, location) {
  const data = await requestApi(`/admin/courts/${courtId}/location`, {
    method: 'PATCH',
    body: JSON.stringify(location),
  });

  return {
    ...data,
    court: normalizeCourt(data.court),
  };
}

export function createBooking(form) {
  return requestApi('/bookings', {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

export function previewBooking(form) {
  return requestApi('/bookings/preview', {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

export function getMyBookings() {
  return requestApi('/my-bookings');
}

export function submitBankTransfer(bookingId) {
  return requestApi(`/bookings/${bookingId}/transfer-submitted`, {
    method: 'PUT',
  });
}
