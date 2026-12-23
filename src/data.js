export const REPAIR_REASONS = [
  'Sửa mặt sân',
  'Thay lưới / cột',
  'Sửa hệ thống đèn',
  'Sửa mái / tường',
  'Khác',
];

export const EQUIPMENT_REASONS = [
  'Đứt lưới / lỏng cột',
  'Đèn chập chờn / hỏng',
  'Máy lạnh / quạt hỏng',
  'Vợt thuê nứt, hỏng',
  'Khóa tủ đồ kẹt',
  'Khác',
];

export const days = [
  'Hôm nay\n14 Th8',
  'Ngày mai\n15 Th8',
  'Thứ Bảy\n16 Th8',
  'Chủ Nhật\n17 Th8',
];

export const times = ['06:00', '07:30', '09:00', '17:00', '18:30', '20:00'];

export const initialCourts = [
  {
    id: 1,
    name: 'Sân Minh Tiến',
    area: 'Quận 7, TP. Hồ Chí Minh',
    price: 85000,
    rating: 4.8,
    image:
      'https://images.unsplash.com/photo-1626224583764-847ea6d7f3b3?auto=format&fit=crop&w=900&q=80',
    status: 'Hoạt động',
    maintenance: null,
    maintenanceSource: null,
  },
  {
    id: 2,
    name: 'VietSmash Badminton',
    area: 'Quận 4, TP. Hồ Chí Minh',
    price: 100000,
    rating: 4.7,
    image:
      'https://images.unsplash.com/photo-1593341646782-e0b495cff86d?auto=format&fit=crop&w=900&q=80',
    status: 'Hoạt động',
    maintenance: null,
    maintenanceSource: null,
  },
  {
    id: 3,
    name: 'Tân Phú Sports Center',
    area: 'Tân Phú, TP. Hồ Chí Minh',
    price: 70000,
    rating: 4.6,
    image:
      'https://images.unsplash.com/photo-1594736797933-d0dc4d63e7f1?auto=format&fit=crop&w=900&q=80',
    status: 'Bảo trì',
    maintenanceSource: 'court',
    maintenance: {
      reason: 'Sửa mặt sân',
      description: 'Thay lớp sơn và kẻ lại đường biên.',
      startDate: '2026-08-20',
      endDate: '2026-08-28',
    },
  },
];

export const initialEquipment = [
  {
    id: 1,
    name: 'Lưới thi đấu',
    code: 'NET-01',
    courtId: 1,
    category: 'Gắn sân',
    status: 'Tốt',
    ticket: null,
  },
  {
    id: 2,
    name: 'Đèn LED sân',
    code: 'LED-01',
    courtId: 1,
    category: 'Gắn sân',
    status: 'Đang sửa',
    ticket: {
      reason: 'Đèn chập chờn / hỏng',
      description: 'Hàng đèn giữa nhấp nháy, ảnh hưởng tầm nhìn buổi tối.',
      startDate: '2026-08-21',
      endDate: '2026-08-23',
      cost: '450000',
      technician: 'Anh Hùng',
      blocksCourt: false,
    },
  },
  {
    id: 3,
    name: 'Bộ vợt cho thuê',
    code: 'RKT-02',
    courtId: 2,
    category: 'Cho thuê',
    status: 'Cần bảo dưỡng',
    ticket: null,
  },
  {
    id: 4,
    name: 'Máy lạnh cụm sân',
    code: 'AC-03',
    courtId: 3,
    category: 'Cơ sở',
    status: 'Hỏng',
    ticket: null,
  },
  {
    id: 5,
    name: 'Tủ đồ / khóa số',
    code: 'LCK-01',
    courtId: 1,
    category: 'Cơ sở',
    status: 'Tốt',
    ticket: null,
  },
];
