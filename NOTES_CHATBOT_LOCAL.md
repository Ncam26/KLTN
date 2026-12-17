# Ghi chú chatbot và thời tiết (bản local)

## Phạm vi hiện tại

- Chatbot hoạt động theo mô hình `hybrid`: AI (khi có API key) chỉ hiểu câu hỏi tự do và trích điều kiện; Laravel vẫn tự kiểm tra sân, giá, lịch trống và thời tiết thật.
- Khi chưa có API key hoặc dịch vụ AI lỗi/timeout, chatbot tự quay về chế độ `guided` thay vì làm hỏng chức năng tìm sân.
- Các câu hỏi phổ biến về chào hỏi, giá, cách đặt sân, tài khoản và thanh toán được trả lời ngay cả khi chưa có API key; không còn bị ép hỏi ngày chơi cho mọi câu.
- Các nút câu hỏi trong giao diện chỉ là ví dụ. Người dùng có thể tự gõ câu khác; nút **Làm lại từ đầu** xóa cả cuộc trò chuyện và các điều kiện đang bám.
- Chế độ local hiểu thêm các cách nói như “cuối tuần sau”, “tối mai”, “sau 6 giờ tối”, “hai tiếng”, “rẻ hơn”, “giờ nào cũng được” và “không giới hạn giá”.
- Câu ngoài phạm vi sẽ được trả lời rõ là ngoài phạm vi thay vì bị ép sang luồng chọn ngày.
- Kết quả được lấy từ sân, lịch đặt, bảo trì và phiếu sửa đang có trong database.
- Chatbot chỉ gợi ý. Nút **Chọn lịch** mở trang đặt sân và hệ thống kiểm tra lại giờ trống; không tự tạo đơn hoặc tự thanh toán.
- Mức giá “tối đa” được hiểu là **tổng tiền của cả thời lượng chơi**, không phải giá mỗi giờ.
- Khi mở trợ lý ở trang đặt sân, trợ lý dùng đúng sân, ngày và thời lượng người dùng đang xem. Nội dung trò chuyện được làm mới khi đổi tài khoản để tránh lộ lịch sử trên máy dùng chung.
- API key AI chỉ được lưu ở backend. Không đặt key vào frontend hoặc biến `VITE_*`.
- Các câu chắc chắn như OTP, tài khoản và thanh toán được xử lý local, không gửi sang Gemini. Trước khi gọi AI, backend che email, số điện thoại và các chuỗi nhạy cảm phổ biến.
- Thời tiết chỉ là thông tin bổ sung. Open-Meteo chỉ được gọi khi sân đã có đủ vĩ độ và kinh độ.
- Đã bỏ tọa độ TP.HCM mặc định. Sân thiếu tọa độ sẽ hiện rõ **Chưa xác định vị trí dự báo**.

## Chạy local

Backend:

```powershell
cd D:\KLTN_badminton_Laravel\KLTN_badminton\backend-laravel
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Frontend:

```powershell
cd D:\KLTN_badminton_Laravel\KLTN_badminton
npm run dev
```

File `.env.development.local` đã trỏ frontend local tới `http://127.0.0.1:8000/api` vì cổng `8080` trên máy đang được Laragon/Apache sử dụng. File `.env` dùng cho production không bị thay đổi.

## Bật chế độ hiểu câu hỏi tự do bằng Gemini

Thêm các biến sau vào `.env` của backend local hoặc Variables của Railway:

```dotenv
AI_CHAT_ENABLED=true
GEMINI_API_KEY=dan_api_key_cua_ban_o_day
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_TIMEOUT=6
```

Sau khi đổi biến môi trường, chạy:

```powershell
php artisan optimize:clear
```

Không có key thì bản local vẫn chạy an toàn ở chế độ cơ bản. AI không có quyền tạo booking, xác nhận thanh toán hoặc tự đưa ra giờ trống; các dữ liệu đó luôn do Laravel quyết định.

## Nhập vị trí đúng cho sân

1. Đăng nhập admin và mở **Quản lý sân**.
2. Bấm **Thêm vị trí** ở sân cần cấu hình.
3. Bấm liên kết mở Google Maps, chọn đúng điểm sân.
4. Nhấp chuột phải vào đúng điểm và sao chép cặp tọa độ.
5. Dán số thứ nhất vào **Vĩ độ**, số thứ hai vào **Kinh độ**, rồi lưu.

Không nên đoán tọa độ từ tên quận vì dự báo có thể thuộc sai địa điểm.

## Trước khi triển khai

- Chỉ triển khai khi đã kiểm tra và đồng ý bản local.
- Backend Railway cần chạy migration mới để thêm `latitude` và `longitude` cho bảng `courts`.
- Frontend Vercel và backend Railway đều phải được cập nhật trong cùng đợt vì giao diện mới gọi `/api/chat` và `/api/weather/recommendation`.
- Sau khi deploy, nhập tọa độ cho từng sân ở trang admin; dữ liệu cũ được giữ nguyên và hai cột mới mặc định để trống.

## Kiểm thử đã thêm

- Chatbot dùng giờ trống thật và không tự tạo booking, kể cả khi câu hỏi được AI phân tích.
- Chatbot hỏi lại khi người dùng chưa cho biết ngày.
- Admin lưu/xóa tọa độ và chặn tọa độ sai.
- Thời tiết không gọi API ngoài khi sân thiếu tọa độ.
- Dự báo chọn trong các khung giờ backend xác nhận còn trống.
- Giờ thời tiết tốt nhất cũng được đưa thành nút **Chọn lịch**, kể cả sân mở cửa ở mốc giờ lẻ như `06:30`.
- Ngày sai và cách nói ngân sách như “tối đa 100k” đã có kiểm thử chống hồi quy.
- Bộ lọc hội thoại có thể được xóa, câu chào không che mất yêu cầu đặt sân, “mãi” không bị hiểu thành “mai”, “mua vợt” không bị hiểu thành thời tiết.
- Khi hỏi “rẻ hơn”, chatbot so sánh với sân được gợi ý trước; khi hỏi thời tiết, chatbot ưu tiên sân đã có tọa độ chính xác.
- Giao diện đã có viewport mobile, chữ nhập đủ lớn trên điện thoại, hỗ trợ phím `Esc`, vùng thông báo cho trình đọc màn hình và thông báo lỗi mạng bằng tiếng Việt.

Kết quả kiểm tra local gần nhất:

- Backend: **42 test đạt, 174 assertion**, không có test lỗi.
- PHP style cho toàn bộ file chatbot/thời tiết mới: đạt.
- Frontend Vite production build: đạt, **1.820 module** được biên dịch.
- Kiểm tra trực tiếp trên trình duyệt: hỏi tự nhiên, bỏ điều kiện và làm lại cuộc trò chuyện đều hoạt động; console không có lỗi/cảnh báo.

Chưa deploy các thay đổi này. Chỉ cập nhật Vercel/Railway sau khi bản local được duyệt.

## Sửa ảnh và kết nối thời tiết — 06/09/2026

- Ảnh upload mới lưu đường dẫn `/storage/courts/...` thay vì cố định host/cổng. Model Court chuyển đường dẫn tương đối và URL localhost cũ thành URL backend hiện tại khi trả API; không thay đổi file ảnh hay dữ liệu URL cũ trong database. URL ảnh bên ngoài vẫn giữ nguyên.
- Lỗi thời tiết local là tiến trình PHP không kết nối được Open-Meteo. Đã khởi động lại backend với quyền mạng và kiểm tra dự báo thật thành công cho S01/S05, mỗi sân trả 3 giờ gợi ý.
- Local: chạy `php artisan serve --host=127.0.0.1 --port=8000` trong backend-laravel; chạy `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174 --strictPort` trong thư mục frontend gốc. Cần giữ hai terminal hoạt động và có internet.
- Kiểm tra sau sửa: cả 5 ảnh HTTP 200; 6 test vị trí/thời tiết đạt (24 assertions). S02/S03/S06 vẫn cần admin nhập tọa độ riêng. Gemini chưa có API key nên chatbot vẫn dùng chế độ hướng dẫn; dự báo Open-Meteo hoạt động độc lập.
- Chưa deploy đợt sửa này.
