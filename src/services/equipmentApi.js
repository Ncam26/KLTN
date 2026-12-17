const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080/api';

function getToken() {
  return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
}

async function requestApi(path, options = {}) {
  const token = getToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({
    message: 'Máy chủ không trả về dữ liệu hợp lệ.',
  }));

  if (!response.ok) {
    const error = new Error(data.message || 'Có lỗi xảy ra. Vui lòng thử lại.');

    error.status = response.status;
    error.errors = data.errors || {};
    error.data = data;

    throw error;
  }

  return data;
}

function normalizeTicket(ticket) {
  if (!ticket) {
    return null;
  }

  return {
    id: ticket.id,
    reason: ticket.reason,
    description: ticket.description || '',
    startDate: ticket.start_date,
    endDate: ticket.expected_end_date,
    technician: ticket.technician || '',
    estimatedCost: Number(ticket.estimated_cost || 0),
    actualCost: ticket.actual_cost === null ? null : Number(ticket.actual_cost),
    blocksCourt: Boolean(ticket.blocks_court),
    status: ticket.status,
    completedAt: ticket.completed_at,
    court: ticket.court || null,
  };
}

export function normalizeEquipment(item) {
  return {
    id: item.id,
    name: item.name,
    code: item.code,
    courtId: item.court_id,
    court: item.court || null,
    category: item.category,
    purchaseDate: item.purchase_date,
    note: item.note || '',
    isActive: Boolean(item.is_active),
    status: item.status,
    ticket: normalizeTicket(item.current_repair),
  };
}

export async function getEquipment() {
  const data = await requestApi('/admin/equipment');

  return data.map(normalizeEquipment);
}

export async function createEquipment(form) {
  const data = await requestApi('/admin/equipment', {
    method: 'POST',
    body: JSON.stringify(form),
  });

  return {
    ...data,
    equipment: normalizeEquipment(data.equipment),
  };
}

export async function updateEquipment(equipmentId, form) {
  const data = await requestApi(`/admin/equipment/${equipmentId}`, {
    method: 'PUT',
    body: JSON.stringify(form),
  });

  return {
    ...data,
    equipment: normalizeEquipment(data.equipment),
  };
}

export async function repairEquipment(equipmentId, form) {
  const data = await requestApi(`/admin/equipment/${equipmentId}/repair`, {
    method: 'PUT',
    body: JSON.stringify(form),
  });

  return {
    ...data,
    equipment: normalizeEquipment(data.equipment),
  };
}

export async function completeRepair(equipmentId, form) {
  const data = await requestApi(`/admin/equipment/${equipmentId}/complete`, {
    method: 'PUT',
    body: JSON.stringify(form),
  });

  return {
    ...data,
    equipment: normalizeEquipment(data.equipment),
  };
}

export async function getRepairHistory(equipmentId) {
  const data = await requestApi(`/admin/equipment/${equipmentId}/repairs`);

  return {
    equipment: data.equipment,
    tickets: data.tickets.map(normalizeTicket),
  };
}

export function retireEquipment(equipmentId) {
  return requestApi(`/admin/equipment/${equipmentId}/retire`, {
    method: 'PUT',
  });
}
