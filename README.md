# Hệ thống quản lý và đặt sân cầu lông Minh Tiến

Khách hàng có thể xem giờ trống, đặt lẻ hoặc theo tháng và theo dõi thanh toán. Quản trị viên duyệt lịch và đối soát chuyển khoản riêng. Phiếu chờ duyệt chưa giữ sân.

## Mã nguồn

- `src/` và `public/`: các thành phần giao diện React và tài nguyên trên nhánh này.
- `backend-laravel/`: API Laravel, migration và kiểm thử. Cấu hình dịch vụ và khóa bí mật được quản lý bên ngoài Git.

## Lịch sử phát triển và triển khai

Nhóm phát triển backend trong kho riêng trước khi tập hợp mã nguồn vào nhánh `anh-minh`. Ngày đưa mã vào kho chung khác với ngày triển khai. Các mốc dưới đây dùng giờ Việt Nam.

| Ngày | Sự kiện | Nguồn đối chiếu |
| --- | --- | --- |
| 05/09/2026 | Sáu commit Laravel, từ khởi tạo đến tích hợp Brevo | Ncam26/Deploy_backendKLTN, từ `3962925` đến `1358c71` |
| 06/12/2026 | Railway ghi nhận một bản triển khai, hiện đã gỡ | Lịch sử triển khai dịch vụ backend |
| 12/12/2026 | Railway ghi nhận bản triển khai thành công | Lịch sử triển khai dịch vụ backend |
| 13/12/2026 | Vercel ghi nhận bản production ở trạng thái Ready | Dự án sanminhtien |
| 16/12/2026 | Nhóm đưa mã Laravel vào kho chung theo chức năng | Các commit từ `2864fd8` đến `f0361d5` trên nhánh `anh-minh` |

Nhóm nhập sáu commit tháng 9 dưới dạng lịch sử tham chiếu, giữ tác giả và thời gian gốc. Mã commit thay đổi vì bản nhập loại trừ nhật ký, seeder, factory, thư mục kiểm thử và README cũ. Các phiên bản tháng 9 có cấu trúc thư mục riêng. Khi tích hợp lịch sử, nhóm giữ nguyên mã ứng dụng hiện hành.

Các mốc triển khai không phải ngày commit và không xác định thời điểm viết từng chức năng.

## Công bố liên quan

[Kiểm soát xung đột lịch đặt sân cầu lông định kỳ](https://ssrc.fit.iuh.edu.vn/conf/article/view/582), Hội thảo khoa học cấp Khoa FIT-IUH, bài số 582.
