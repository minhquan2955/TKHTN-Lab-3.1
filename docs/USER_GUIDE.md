# HƯỚNG DẪN SỬ DỤNG GIAO DIỆN WEB — SMART FARM IoT

## 1. Đăng nhập (`/login`)
- Nhập tên đăng nhập và mật khẩu được cấp (tài khoản Admin khởi tạo từ `.env`).
- Hệ thống hỗ trợ tự động làm mới phiên (Refresh Token Rotation) và chuyển đổi giao diện Sáng/Tối ở góc phải thanh tiêu đề.

## 2. Các trang chức năng chính (13 trang)
1. **`/dashboard` (Tổng quan)**: Xem 7 thông số cảm biến thực tế từ ESP32, trạng thái Backend/HiveMQ/WebSocket/ESP32, chế độ AUTO/MANUAL, trạng thái 6 Relay, biểu đồ nhiệt độ & độ ẩm đất, cảnh báo mới nhất và lịch sử RPC gần nhất.
2. **`/monitoring` (Giám sát cảm biến)**: Theo dõi trạng thái hợp lệ cảm biến (`dhtValid`, `waterValid`), cường độ sóng Wi-Fi (`RSSI`) và biểu đồ tổng hợp 30 mẫu gần nhất.
3. **`/control` (Điều khiển thiết bị)**: Chuyển đổi `AUTO` ↔ `MANUAL`, điều khiển từng thiết bị (Bơm, Van A, Van B, Quạt, Đèn, Phun sương), hoặc thao tác khẩn cấp (`Tắt toàn bộ`, `Dừng tưới`, `Reset cảnh báo phần cứng`, `Tắt còi Buzzer`). Mọi nút đều hiển thị trạng thái chờ RPC và chỉ xác nhận thành công khi ESP32 phản hồi.
4. **`/irrigation` (Quản lý tưới tiêu)**: Quan sát sơ đồ bể nước (mực nước %, khóa `<15%`), thời gian bơm chạy (`0–60s`), độ ẩm đất Khu A/B, kích hoạt tưới từng khu hoặc đồng thời. Hệ thống hiển thị rõ lý do nếu tưới bị khóa.
5. **`/automation` (Điều khiển tự động)**: Cấu hình các cặp ngưỡng Hysteresis (`soilOn < soilOff`, `tempOff < tempOn <= 60`, `lightOn < lightOff`) và gửi đồng bộ xuống ESP32 qua HiveMQ. Các giới hạn bảo vệ máy bơm được hiển thị dạng chỉ đọc.
6. **`/analytics` (Phân tích dữ liệu)**: Lọc dữ liệu lịch sử theo `1h`, `24h`, `7 ngày`, `30 ngày` hoặc khoảng tùy chọn; xem bảng `Min / TB / Max` và tải xuống file `CSV`.
7. **`/alarms` (Cảnh báo)**: Lọc theo trạng thái (`ACTIVE`, `ACKNOWLEDGED`, `RESOLVED`) và mức độ; phân biệt nút **Xác nhận đã đọc** (trên Web) với **Reset cảnh báo phần cứng** (gửi RPC xuống ESP32).
8. **`/devices` (Quản lý thiết bị)**: Xem danh sách node ESP32, topic MQTT, sự kiện Online/Offline (ADMIN có thể thêm/xóa thiết bị).
9. **`/farms` (Quản lý nông trại)**: Xem và quản trị các nông trại (ADMIN).
10. **`/history` (Nhật ký điều khiển)**: Tra cứu lịch sử toàn bộ lệnh RPC kèm `requestId`, người gửi, trạng thái và nội dung phản hồi/lỗi từ ESP32.
11. **`/users` (Quản lý người dùng — Chỉ ADMIN)**: Tạo tài khoản, khóa/mở khóa, phân quyền `ADMIN`/`OPERATOR`/`VIEWER` và xem `Audit Log`.
12. **`/settings` (Cài đặt)**: Kiểm tra sức khỏe hạ tầng (Backend, MySQL, HiveMQ, Client ID, Namespace), đổi mật khẩu và bật/tắt Dark Mode.
