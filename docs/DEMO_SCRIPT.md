# KỊCH BẢN DEMO BẢO VỆ LAB 3.1 (DEMO SCRIPT)

## Chuẩn bị trước khi trình bày (2 phút)
1. Chạy `docker compose ps` đảm bảo 3 container `smartfarm-mysql`, `smartfarm-backend`, `smartfarm-frontend` ở trạng thái `Up (healthy)`.
2. Mở trình duyệt truy cập `http://localhost:3080` (Dashboard) và `http://localhost:8080/swagger-ui.html` (Swagger UI).
3. Mở Wokwi Project `https://wokwi.com/projects/482657005563505665`, nạp `firmware/mqtt_config.h` và `firmware/sketch.ino`, nhấn **Start Simulation**.

## Trình tự Demo trực tiếp (8 phút)
1. **Kiểm tra Health & Kết nối HiveMQ (1 phút)**:
   - Vào trang **Cài đặt** (`/settings`) hoặc gọi `GET /api/v1/health/system` để chứng minh Backend (`UP`), MySQL (`UP`), HiveMQ (`UP`, `tcp://broker.hivemq.com:1883`) và ESP32 (`ONLINE`).
2. **Luồng Telemetry ESP32 → Dashboard (1.5 phút)**:
   - Trên Wokwi, kéo thanh trượt DHT22 (nhiệt độ lên `36°C`) hoặc biến trở `soilA` (xuống `20%`).
   - Quan sát Serial Monitor gửi `[MQTT] Telemetry sent` và Dashboard React tự động cập nhật realtime qua WebSocket (không cần bấm F5).
   - Chứng minh chế độ **AUTO** trên ESP32 tự mở Van A, đợi `500ms` rồi bật Bơm; nhiệt độ `> 35°C` tự bật Quạt.
3. **Luồng Điều khiển từ xa RPC (2 phút)**:
   - Vào trang **Điều khiển thiết bị** (`/control`), bấm **Chuyển sang MANUAL** → quan sát trạng thái `SENT` chuyển sang `SUCCESS` khi ESP32 phản hồi.
   - Bật/tắt **Quạt**, **Đèn**, **Phun sương** → quan sát LED tương ứng trên mạch Wokwi sáng/tắt ngay lập tức.
   - Vào **Quản lý tưới tiêu** (`/irrigation`), bấm **Tưới Khu vực A** → chứng minh bơm chỉ chạy sau khi Van A mở.
4. **Kiểm chứng An toàn Thủy lực & Bảo vệ Mực nước (1.5 phút)**:
   - Trên Wokwi, kéo cảm biến siêu âm HC-SR04 sao cho `distance = 90cm` (`waterLevel = 10% < 15%`).
   - Quan sát ESP32 ngắt bơm khẩn cấp, kêu Buzzer, hiện `LOW WATER - LOCKED` trên LCD; Dashboard hiện cảnh báo `LOW_WATER (CRITICAL)` và khóa nút tưới kèm lý do rõ ràng.
5. **Offline Edge Computing (1 phút)**:
   - Ngắt Wi-Fi/MQTT hoặc dừng container Backend trong giây lát: chứng minh ESP32 vẫn tự điều khiển Hysteresis cục bộ và bảo vệ bơm bình thường trên LCD/LED.
6. **Phân tích, CSV & Bảo mật RBAC (1 phút)**:
   - Vào **Phân tích dữ liệu** (`/analytics`) xem Min/Max/Avg và tải xuống file CSV.
   - Vào **Nhật ký điều khiển** (`/history`) xem `requestId`, `status` (`SUCCESS`/`REJECTED`) và **Người dùng** (`/users`) giới thiệu phân quyền `ADMIN` / `OPERATOR` / `VIEWER`.
