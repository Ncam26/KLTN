import { useEffect, useMemo, useState } from 'react';
import './booking-features.css';
import { isMaintenance } from './utils';
import { AdminApp } from './components/admin/AdminApp';
import { Toast } from './components/Toast';
import { AuthModal } from './components/user/AuthModal';
import { BookingPage } from './components/user/BookingPage';
import { ChatAssistant } from './components/user/ChatAssistant';
import { HomePage } from './components/user/HomePage';
import { MyBookings } from './components/user/MyBookings';
import { Profile } from './components/user/Profile';
import { UserHeader } from './components/user/UserHeader';
import {
  clearLogin,
  getProfile,
  getSavedToken,
  getSavedUser,
  logoutUser,
  updateSavedUser,
} from './services/authApi';
import { getCourts } from './services/courtApi';
import { getEquipment } from './services/equipmentApi';

export function App() {
  const savedUser = getSavedUser();

  const [role, setRole] = useState(savedUser?.role || 'guest');

  const [currentUser, setCurrentUser] = useState(savedUser);

  const [userPage, setUserPage] = useState('home');

  const [adminPage, setAdminPage] = useState('dashboard');

  const [mobileOpen, setMobileOpen] = useState(false);

  const [authOpen, setAuthOpen] = useState(false);

  const [authMode, setAuthMode] = useState('login');

  const [search, setSearch] = useState('');

  const [courtList, setCourtList] = useState([]);

  const [court, setCourt] = useState(null);

  const [equipment, setEquipment] = useState([]);

  const [favorites, setFavorites] = useState([]);

  const [bookings, setBookings] = useState([]);

  const [notice, setNotice] = useState('');

  const [chatOpen, setChatOpen] = useState(false);

  const [chatSelection, setChatSelection] = useState(null);

  const [bookingAssistantContext, setBookingAssistantContext] = useState(null);

  const filteredCourts = useMemo(
    () =>
      courtList.filter((item) =>
        `${item.code || ''} ${item.name} ${item.area}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [search, courtList],
  );

  // Giữ nguyên: lấy thông tin người đang đăng nhập
  useEffect(() => {
    if (!getSavedToken()) {
      return;
    }

    getProfile()
      .then((user) => {
        setCurrentUser(user);
        setRole(user.role);
        updateSavedUser(user);
      })
      .catch(() => {
        clearLogin();
        setCurrentUser(null);
        setRole('guest');
      });
  }, []);

  // Tải danh sách sân khi mở trang
  useEffect(() => {
    reloadCourts();
  }, []);
  // Chỉ tải thiết bị khi đăng nhập bằng admin
  useEffect(() => {
    if (role === 'admin') {
      reloadEquipment();
    }
  }, [role]);

  function showNotice(text) {
    setNotice(text);

    setTimeout(() => {
      setNotice('');
    }, 3000);
  }

  function saveCourts(nextList) {
    setCourtList(nextList);

    setCourt((current) => {
      if (!current) {
        return nextList[0] || null;
      }

      return nextList.find((item) => item.id === current.id) || nextList[0] || null;
    });
  }

  function applyEquipmentCourts(nextEquipment, nextCourts = courtList) {
    const blockedIds = new Set(
      nextEquipment
        .filter((item) => item.ticket?.blocksCourt && item.status === 'Đang sửa')
        .map((item) => item.courtId),
    );

    const synced = nextCourts.map((item) => {
      const blocking = nextEquipment.find(
        (equipmentItem) =>
          equipmentItem.courtId === item.id &&
          equipmentItem.ticket?.blocksCourt &&
          equipmentItem.status === 'Đang sửa',
      );

      if (blocking) {
        return {
          ...item,
          status: 'Bảo trì',
          maintenanceSource: item.maintenanceSource || 'equipment',

          maintenance: item.maintenance || {
            reason: blocking.ticket.reason,

            description: blocking.ticket.description,

            startDate: blocking.ticket.startDate,

            endDate: blocking.ticket.endDate,
          },
        };
      }

      if (item.maintenanceSource === 'equipment' && !blockedIds.has(item.id)) {
        return {
          ...item,
          status: 'Hoạt động',
          maintenance: null,
          maintenanceSource: null,
        };
      }

      return item;
    });

    setEquipment(nextEquipment);
    saveCourts(synced);
  }

  function saveEquipmentTicket(id, ticket) {
    const nextEquipment = equipment.map((item) =>
      item.id === id
        ? {
            ...item,
            status: 'Đang sửa',
            ticket,
          }
        : item,
    );

    applyEquipmentCourts(nextEquipment);
  }

  function completeEquipment(target) {
    const nextEquipment = equipment.map((item) =>
      item.id === target.id
        ? {
            ...item,
            status: 'Tốt',
            ticket: null,
          }
        : item,
    );

    applyEquipmentCourts(nextEquipment);

    showNotice(`Đã hoàn tất sửa ${target.name}.`);
  }

  function selectCourt(item) {
    if (isMaintenance(item)) {
      showNotice('Sân đang bảo trì hôm nay. Bạn có thể kiểm tra ngày khác.');
    }

    setChatSelection(null);
    setCourt(item);
    setUserPage('booking');

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  function changeUserPage(page) {
    if (page !== 'booking') {
      setChatSelection(null);
    }

    setUserPage(page);
  }

  function handleBookingCreated(booking) {
    setBookings((current) => [booking, ...current]);
  }

  function chooseChatSuggestion(suggestion) {
    const selectedCourt = courtList.find(
      (item) => Number(item.id) === Number(suggestion.court_id),
    );

    if (!selectedCourt) {
      showNotice('Sân trong gợi ý không còn tồn tại. Vui lòng tìm lại.');
      return;
    }

    setCourt(selectedCourt);
    setChatSelection({
      courtId: selectedCourt.id,
      date: suggestion.date,
      duration: Number(suggestion.duration || 1),
      startTime: suggestion.start_time,
      requestId: Date.now(),
    });
    setUserPage('booking');
    setChatOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function login(user) {
    setCurrentUser(user);
    setRole(user.role);
    setAuthOpen(false);

    showNotice(
      user.role === 'admin' ? 'Đã vào trang quản trị.' : 'Đăng nhập thành công.',
    );
  }

  function handleUserUpdated(user) {
    setCurrentUser(user);
    setRole(user.role);
    updateSavedUser(user);
  }

  async function logout() {
    try {
      await logoutUser();
    } catch {
      clearLogin();
    }

    setCurrentUser(null);
    setRole('guest');
    setChatOpen(false);
    setChatSelection(null);
    setUserPage('home');

    showNotice('Đã đăng xuất.');
  }

  async function reloadCourts() {
    try {
      const data = await getCourts();

      saveCourts(data);
    } catch (error) {
      showNotice(error.message);
    }
  }

  async function reloadEquipment() {
    try {
      const data = await getEquipment();
      setEquipment(data);
    } catch (error) {
      showNotice(error.message);
    }
  }

  function openLogin() {
    setAuthMode('login');
    setAuthOpen(true);
  }

  if (role === 'admin') {
    return (
      <>
        <AdminApp
          adminPage={adminPage}
          setAdminPage={setAdminPage}
          logout={logout}
          showNotice={showNotice}
          courts={courtList}
          saveCourts={saveCourts}
          equipment={equipment}
          saveEquipment={setEquipment}
          reloadCourts={reloadCourts}
          user={currentUser}
        />

        <Toast notice={notice} />
      </>
    );
  }

  return (
    <>
      <UserHeader
        page={userPage}
        setPage={changeUserPage}
        openAuth={openLogin}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        isUser={role === 'user'}
        logout={logout}
        userName={currentUser?.name}
      />

      {userPage === 'home' && (
        <HomePage
          search={search}
          setSearch={setSearch}
          courts={filteredCourts}
          selectCourt={selectCourt}
          favorites={favorites}
          setFavorites={setFavorites}
          onOpenChat={() => setChatOpen(true)}
        />
      )}

      {userPage === 'booking' && (
        <BookingPage
          customerId={currentUser?.id}
          courts={courtList}
          court={court}
          setCourt={setCourt}
          isUser={role === 'user'}
          openAuth={openLogin}
          onBookingCreated={handleBookingCreated}
          showNotice={showNotice}
          requestedSelection={chatSelection}
          onSelectionConsumed={() => setChatSelection(null)}
          onAssistantContextChange={setBookingAssistantContext}
        />
      )}

      {userPage === 'bookings' && (
        <MyBookings
          bookings={bookings}
          setPage={changeUserPage}
          showNotice={showNotice}
        />
      )}

      {userPage === 'profile' && (
        <Profile
          isUser={role === 'user'}
          user={currentUser}
          openAuth={openLogin}
          onUserUpdated={handleUserUpdated}
          showNotice={showNotice}
        />
      )}

      <Toast notice={notice} />

      <ChatAssistant
        key={currentUser?.id ? `user-${currentUser.id}` : 'guest'}
        open={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        onChoose={chooseChatSuggestion}
        seedContext={userPage === 'booking' ? bookingAssistantContext : null}
      />

      {authOpen && (
        <AuthModal
          mode={authMode}
          setMode={setAuthMode}
          login={login}
          close={() => setAuthOpen(false)}
          showNotice={showNotice}
        />
      )}
    </>
  );
}
