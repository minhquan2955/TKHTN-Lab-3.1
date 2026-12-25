# KẾ HOẠCH KIỂM THỬ HỆ THỐNG (TEST PLAN) — SMART FARM IoT

## 1. Phạm vi và Phân loại Kiểm thử
- **Unit & Integration Test Backend (JUnit 5 + Mockito + H2/Flyway)**: Kiểm tra logic MQTT topic, Telemetry null-safe, RPC lifecycle, RBAC và JWT.
- **Unit & Component Test Frontend (Vitest + React Testing Library)**: Kiểm tra validation Hysteresis và Protected Route.
- **E2E Tự động qua HiveMQ thật (`scripts/e2e-test.mjs`)**: Dùng node mô phỏng giao thức ESP32 kết nối thật tới `broker.hivemq.com:1883` và kiểm thử toàn bộ luồng REST + WebSocket + MySQL trên Docker Compose.
- **Kiểm thử thủ công trên Wokwi Browser**: Chạy firmware thực tế trên trang mô phỏng Wokwi (cần thao tác người dùng mở Wokwi).

## 2. Danh sách 40 Test Case Bắt buộc (TC01 – TC40)
- **TC01**: ESP32 kết nối WiFi (`Wokwi-GUEST`)
- **TC02**: ESP32 kết nối HiveMQ (`broker.hivemq.com:1883`)
- **TC03**: Backend kết nối HiveMQ (`MqttConnectionManager` + `MqttHealthIndicator`)
- **TC04**: ESP32 Publish Telemetry JSON lên `smartfarm/{ns}/{deviceId}/telemetry`
- **TC05**: Backend nhận Telemetry qua `TelemetryMessageHandler`
- **TC06**: Lưu dữ liệu Telemetry vào MySQL (`telemetry` & `actuator_states`)
- **TC07**: Dashboard cập nhật realtime qua STOMP `/topic/telemetry/{id}`
- **TC08**: Chuyển chế độ Manual (`setAutoMode(false)`)
- **TC09**: Bật/tắt quạt (`setFan`)
- **TC10**: Bật/tắt đèn (`setLamp`)
- **TC11**: Bật/tắt phun sương (`setMist`)
- **TC12**: Điều khiển van A (`setValveA`)
- **TC13**: Điều khiển van B (`setValveB`)
- **TC14**: Điều khiển máy bơm (`setPump` kèm điều kiện mở van)
- **TC15**: Tưới khu vực A (`irrigateA`)
- **TC16**: Tưới khu vực B (`irrigateB`)
- **TC17**: Tưới đồng thời (`irrigateBoth`)
- **TC18**: Dừng tưới (`stopWater`)
- **TC19**: Tắt toàn bộ (`allOff`)
- **TC20**: Bảo vệ mực nước thấp (`waterLocked` khi `<15%`, từ chối tưới)
- **TC21**: Bảo vệ máy bơm chạy quá thời gian (`MAX_PUMP_RUNTIME = 60000ms`)
- **TC22**: Cảm biến không hợp lệ (`dhtValid=false`/`waterValid=false` lưu `NULL`, tạo Alarm)
- **TC23**: RPC Timeout (không có phản hồi → `TIMEOUT`, không retry)
- **TC24**: RPC Response không đúng `deviceId`/`requestId` bị bỏ qua
- **TC25**: MQTT Reconnect & Resubscribe
- **TC26**: WiFi Reconnect trên ESP32
- **TC27**: Auto Mode hoạt động khi mất mạng (Edge Control)
- **TC28**: Backend Restart giữ nguyên dữ liệu MySQL & tự kết nối lại HiveMQ
- **TC29**: Database Restart giữ dữ liệu trên Persistent Volume
- **TC30**: WebSocket STOMP kết nối, xác thực JWT và tự reconnect
- **TC31**: Login thành công (JWT + Refresh Token)
- **TC32**: Login thất bại (401) & Rate Limit (429)
- **TC33**: Phân quyền `ADMIN`
- **TC34**: Phân quyền `OPERATOR`
- **TC35**: Phân quyền `VIEWER` (chỉ xem, chặn `403` khi điều khiển)
- **TC36**: Truy cập tài nguyên nông trại không được gán quyền (`403`)
- **TC37**: Giao diện Mobile Responsive
- **TC38**: Truy vấn lịch sử & thống kê Min/Max/Avg
- **TC39**: Xuất dữ liệu CSV
- **TC40**: Docker Compose khởi động toàn bộ 3 container healthy

## 3. Kiểm thử vườn rau hai luống

| Ca | Thiết lập và thao tác | Kết quả mong đợi | Cách kiểm tra |
| --- | --- | --- | --- |
| TC41 | Mở van A trong khi bơm dừng, sau đó quan sát mẫu có bơm hoạt động | Chỉ luống A chuyển sang **Đang tưới** khi cả van A và bơm bật | Vitest và Wokwi |
| TC42 | Hai van mở khi bơm chạy. Sau đó ESP32 dừng bơm và báo `waterLocked` | Có phiên riêng cho A và B. API trả `LOW_WATER` khi mẫu dừng có cờ khóa nước hợp lệ | MockMvc/H2 và Wokwi |
| TC43 | Để thiếu mẫu quá 10 giây giữa phiên, rồi kết nối lại và tải nhật ký | Phiên trước khoảng trống có `outcome=UNCONFIRMED`, `stoppedAt=null` | MockMvc/H2 và Wokwi |
| TC44 | Mở trang tưới trên điện thoại cùng LAN, chọn MANUAL, tưới luống B rồi dừng | Nút thao tác dùng được trên màn hình hẹp. Nhật ký ghi phiên MANUAL và trạng thái dừng | Điện thoại và Wokwi |
| TC45 | Tải lại nhật ký sau khi đã có telemetry lưu, thử các bộ lọc 1, 6 và 24 giờ | Kết quả vẫn dựa vào lịch sử thiết bị đã lưu và tối đa 50 phiên trong khoảng đã chọn | Dashboard và API |
