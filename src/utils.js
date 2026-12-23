export function isMaintenance(court, selectedDate = today()) {
  if (court?.status !== 'Bảo trì') {
    return false;
  }

  const maintenance = court.maintenance;

  if (!maintenance?.startDate || !maintenance?.endDate) {
    return true;
  }

  return selectedDate >= maintenance.startDate && selectedDate <= maintenance.endDate;
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN');
}

export function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formatMoney(value) {
  const number = Number(value);
  if (!number) return '0đ';
  return `${number.toLocaleString('vi-VN')}đ`;
}

export function equipmentStatusClass(status) {
  if (status === 'Tốt') return 'success';
  if (status === 'Cần bảo dưỡng') return 'maintenance';
  return 'danger';
}
