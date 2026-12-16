# TÀI LIỆU BẢO MẬT HỆ THỐNG — SMART FARM IoT

## 1. Các cơ chế bảo mật đã triển khai
1. **Xác thực JWT + Refresh Token Rotation**:
   - Access Token ký HS256 với `JWT_SECRET` đọc từ biến môi trường `.env` (tối thiểu 256-bit, không hardcode trong mã nguồn).
   - Refresh Token sinh ngẫu nhiên 48 byte, chỉ lưu mã băm `SHA-256` trong bảng `refresh_tokens`; khi làm mới sẽ thu hồi token cũ ngay lập tức (chống tái sử dụng token bị đánh cắp).
2. **Mã hóa Mật khẩu**: BCrypt với cost factor `12`. Không lưu plaintext, không ghi mật khẩu hoặc token vào log.
3. **Phân quyền RBAC & Resource-level Authorization**:
   - `ROLE_ADMIN`: Toàn quyền quản trị hệ thống, người dùng, nông trại, thiết bị, audit log.
   - `ROLE_OPERATOR`: Xem dữ liệu và điều khiển thiết bị / xử lý cảnh báo thuộc nông trại được gán quyền.
   - `ROLE_VIEWER`: Chỉ xem Dashboard, biểu đồ, lịch sử; bị chặn `403 Forbidden` khi gửi lệnh RPC hoặc xác nhận cảnh báo, và bị chặn nếu truy cập nông trại không được gán.
4. **Chống tấn công Brute-force (`LoginRateLimitService`)**: Giới hạn tối đa 5 lần đăng nhập sai trong cửa sổ 300 giây theo cặp `IP + username`, trả về HTTP `429 Too Many Requests`.
5. **Bảo mật WebSocket STOMP (`WebSocketAuthChannelInterceptor`)**: Xác thực JWT khi `CONNECT` và kiểm tra quyền sở hữu/thành viên nông trại khi `SUBSCRIBE` vào các kênh thiết bị.
6. **Kiến trúc không lộ MQTT / MySQL ra Frontend**: Trình duyệt chỉ giao tiếp với Nginx (`:3080`) → Spring Boot (`:8080`); MySQL chỉ mở trên mạng nội bộ `smartfarm-net`.
7. **Quản lý Bí mật**: File `.env` được liệt kê trong `.gitignore`, không commit lên Git. Tài khoản quản trị ban đầu được tạo qua biến môi trường `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD`.

## 2. Hạn chế bảo mật của môi trường mô phỏng (HiveMQ Public)
- `broker.hivemq.com:1883` là **public broker không có TLS và không yêu cầu username/password**.
- Bất kỳ ai biết topic đều có thể quan sát hoặc gửi gói tin tới namespace `sf-lab31-9f4k2m`.
- Do đó, **tuyệt đối không sử dụng HiveMQ Public cho thiết bị phần cứng thực tế hay dữ liệu sản xuất nhạy cảm**. Khi triển khai thực tế, cần chuyển sang HiveMQ Cloud (TLS port `8883` + ACL username/password) bằng cách cập nhật biến môi trường `MQTT_BROKER_URL`, `MQTT_USERNAME`, `MQTT_PASSWORD` và bật `#define MQTT_USE_AUTH 1` trong `firmware/mqtt_config.h`.
