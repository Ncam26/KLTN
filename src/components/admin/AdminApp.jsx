import {
  BellRing,
  Building2,
  CalendarDays,
  FileBarChart,
  LayoutDashboard,
  UserRound,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { AdminBookings } from './AdminBookings';
import { AdminCourts } from './AdminCourts';
import { AdminCustomers } from './AdminCustomers';
import { AdminDashboard } from './AdminDashboard';
import { AdminEquipment } from './AdminEquipment';
import { AdminReports } from './AdminReports';
import { Promotions } from '../user/Promotions';
import { CustomerTypeReport } from './CustomerTypeReport';

const menus = [
  ['dashboard', LayoutDashboard, 'Tổng quan'],
  ['courts', Building2, 'Quản lý sân'],
  ['equipment', Wrench, 'Sửa chữa thiết bị'],
  ['bookings', CalendarDays, 'Lịch đặt sân'],
  ['customers', Users, 'Khách hàng'],
  ['reports', FileBarChart, 'Báo cáo thống kê'],
  ['promotions', Zap, 'Khuyến mãi'],
];

export function AdminApp({
  adminPage,
  setAdminPage,
  logout,
  showNotice,
  courts,
  saveCourts,
  equipment,
  saveEquipment,
  reloadCourts,
  user,
}) {
  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <button className="brand">
          <span>
            <Zap size={17} fill="currentColor" />
          </span>
          SÂN MINH TIẾN
        </button>
        <p>QUẢN TRỊ HỆ THỐNG</p>
        {menus.map(([key, Icon, label]) => (
          <button
            className={adminPage === key ? 'active' : ''}
            onClick={() => setAdminPage(key)}
            key={key}
          >
            <Icon size={18} /> {label}
          </button>
        ))}
        <button className="logout" onClick={logout}>
          <UserRound size={18} /> Đăng xuất
        </button>
      </aside>

      <main className="admin-main">
        <header className="admin-top">
          <div>
            <p>Xin chào,</p>
            <h1>{user?.name || 'Quản trị viên'}</h1>
          </div>
          <div>
            <button>
              <BellRing size={19} />
            </button>
            <div className="admin-avatar">
              {(user?.name || 'A').trim().charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {adminPage === 'dashboard' && (
          <AdminDashboard setAdminPage={setAdminPage} showNotice={showNotice} />
        )}
        {adminPage === 'courts' && (
          <AdminCourts
            courts={courts}
            saveCourts={saveCourts}
            showNotice={showNotice}
          />
        )}
        {adminPage === 'equipment' && (
          <AdminEquipment
            courts={courts}
            equipment={equipment}
            saveEquipment={saveEquipment}
            reloadCourts={reloadCourts}
            showNotice={showNotice}
          />
        )}
        {adminPage === 'bookings' && (
          <AdminBookings courts={courts} showNotice={showNotice} />
        )}
        {adminPage === 'customers' && <AdminCustomers showNotice={showNotice} />}
        {adminPage === 'reports' && (
          <>
            <CustomerTypeReport />
            <AdminReports showNotice={showNotice} />
          </>
        )}
        {adminPage === 'promotions' && <Promotions admin />}
      </main>
    </div>
  );
}
