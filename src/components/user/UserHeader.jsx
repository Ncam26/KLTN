import { LogOut, Menu, UserRound, Zap } from 'lucide-react';

const links = [
  ['home', 'Trang chủ'],
  ['booking', 'Đặt sân'],
  ['bookings', 'Lịch của tôi'],
  ['profile', 'Tài khoản'],
];

export function UserHeader({
  page,
  setPage,
  openAuth,
  mobileOpen,
  setMobileOpen,
  isUser,
  logout,
  userName,
}) {
  function changePage(nextPage) {
    const protectedPages = ['bookings', 'profile'];

    if (!isUser && protectedPages.includes(nextPage)) {
      openAuth();
      setMobileOpen(false);
      return;
    }

    setPage(nextPage);
    setMobileOpen(false);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  return (
    <header className="topbar">
      <button className="brand" onClick={() => changePage('home')}>
        <span>
          <Zap size={17} fill="currentColor" />
        </span>
        SÂN MINH TIẾN
      </button>

      <nav>
        {links.map(([key, label]) => (
          <button
            key={key}
            className={page === key ? 'active' : ''}
            onClick={() => changePage(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {isUser ? (
        <div className="header-account">
          <button
            type="button"
            className="user-button"
            onClick={() => changePage('profile')}
          >
            <UserRound size={17} />
            {userName || 'Người dùng'}
          </button>

          <button
            type="button"
            className="logout-button"
            title="Đăng xuất"
            onClick={logout}
          >
            <LogOut size={17} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="avatar"
          onClick={openAuth}
          aria-label="Đăng nhập"
        >
          <UserRound size={18} />
        </button>
      )}

      <button
        type="button"
        className="menu-button"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        <Menu />
      </button>

      {mobileOpen && (
        <div className="mobile-menu">
          {links.map(([key, label]) => (
            <button type="button" key={key} onClick={() => changePage(key)}>
              {label}
            </button>
          ))}

          {isUser ? (
            <button type="button" className="mobile-logout" onClick={logout}>
              Đăng xuất
            </button>
          ) : (
            <button type="button" onClick={openAuth}>
              Đăng nhập
            </button>
          )}
        </div>
      )}
    </header>
  );
}
