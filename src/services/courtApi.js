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

export function getAvailableTimes(courtId, date) {
  const query = new URLSearchParams({ court_id: courtId, date });
  return requestApi(`/bookings/available-times?${query}`);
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

export function getWeatherRecommendation(courtId, date, duration) {
  const query = new URLSearchParams({
    court_id: courtId,
    date,
    duration,
  });

  return requestApi(`/weather/recommendation?${query}`);
}

export function getMyBookings() {
  return requestApi('/my-bookings');
}

export function submitBankTransfer(bookingId) {
  return requestApi(`/bookings/${bookingId}/transfer-submitted`, {
    method: 'PUT',
  });
}
