# Sân Minh Tiến – Hệ thống quản lý và đặt sân cầu lông

Giao diện đặt sân cầu lông xây dựng bằng React + Vite.

## Cấu trúc

```text
src/
  main.jsx     # Toàn bộ component và trạng thái giao diện
  styles.css   # Toàn bộ CSS thuần
```

## Chạy dự án

```bash
npm install
npm run dev
```

Mở địa chỉ Vite hiển thị trong Terminal, thường là `http://localhost:5173`.

## Giao diện có sẵn

- Trang chủ, tìm sân và thẻ sân nổi bật
- Thả tim sân yêu thích
- Chọn sân, ngày, giờ và xác nhận đặt sân (frontend demo)
- Lịch đặt và trang tài khoản
- Đăng nhập/đăng ký trong popup

## Backend

Backend Laravel + MySQL nằm trong thư mục `backend-laravel`.
Xem hướng dẫn cài đặt và danh sách API tại `backend-laravel/README-KLTN.md`.
