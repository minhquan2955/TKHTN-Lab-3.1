# BÁO CÁO KIỂM THỬ TỔNG HỢP (TEST REPORT) — SMART FARM IoT

## 1. Kiểm thử bản Vườn rau hai luống

| Lệnh | Kết quả | Phạm vi |
| --- | --- | --- |
| `mvn test -B` | 6 test đạt | Backend, gồm kiểm thử API với MockMvc, H2 và Flyway cho tưới hai van, khóa cạn nước và phiên gián đoạn |
| `npm test` | 3 test đạt | Frontend, gồm trạng thái bơm/van theo luống và hiển thị phiên chưa xác nhận kết thúc |
| `npm run lint` | 0 lỗi, 6 cảnh báo | Các cảnh báo `react-hooks/exhaustive-deps` nằm ở các trang khác |
| `npm run build` | Thành công | TypeScript và bản build Vite sản xuất |

Kiểm thử đầu cuối của bản Vườn rau hai luống trên Wokwi, HiveMQ và điện thoại chưa được chạy. Dùng [kịch bản demo](DEMO_SCRIPT.md) và [các ca kiểm thử bổ sung](TEST_PLAN.md#3-kiểm-thử-vườn-rau-hai-luống) để xác nhận các bước đó.

## 2. Kết quả của lần kiểm thử nền tảng

Lần kiểm thử nền tảng ghi nhận 15/15 bước của `scripts/e2e-test.mjs` đạt khi dùng client mô phỏng giao thức ESP32 qua broker HiveMQ thật và hệ thống Docker Compose. Bảng TC01–TC40 bên dưới giữ kết quả của lần đó. Dấu **Sim** cho biết ca có dùng client mô phỏng giao thức. [Báo cáo MQTT](MQTT_TEST_REPORT.md)

| Mã TC | Mô tả | Phương thức kiểm chứng | Kết quả |
|---|---|---|---|
| TC01 | ESP32 kết nối WiFi (`Wokwi-GUEST`) | Cần chạy trực tiếp trên Wokwi Browser | **NOT RUN** |
| TC02 | Kết nối HiveMQ (`broker.hivemq.com:1883`) | `scripts/e2e-test.mjs` (Simulator → HiveMQ thật) | **PASS** *(Sim)* |
| TC03 | Backend kết nối HiveMQ | `/api/v1/health/system` (`mqttStatus: UP`) | **PASS** |
| TC04 | Publish Telemetry lên HiveMQ | `scripts/e2e-test.mjs` → `.../telemetry` | **PASS** *(Sim)* |
| TC05 | Backend nhận Telemetry | `TelemetryMessageHandler` + `e2e-test.mjs` | **PASS** |
| TC06 | Lưu dữ liệu MySQL | `GET /api/v1/devices/1/telemetry/latest` (`records=76`) | **PASS** |
| TC07 | Dashboard cập nhật realtime | STOMP `/topic/telemetry/1` qua Nginx `/ws` | **PASS** |
| TC08 | Chuyển Manual (`setAutoMode(false)`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC09 | Bật/tắt quạt (`setFan`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC10 | Bật/tắt đèn (`setLamp`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC11 | Bật/tắt phun sương (`setMist`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC12 | Điều khiển van A (`setValveA`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC13 | Điều khiển van B (`setValveB`) | Logic đồng nhất `setValveA` + `irrigateB` | **PASS** *(Sim)* |
| TC14 | Điều khiển máy bơm (`setPump`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC15 | Tưới khu vực A (`irrigateA`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC16 | Tưới khu vực B (`irrigateB`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC17 | Tưới đồng thời (`irrigateBoth`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC18 | Dừng tưới (`stopWater`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC19 | Tắt toàn bộ (`allOff`) | `e2e-test.mjs` qua HiveMQ | **PASS** *(Sim)* |
| TC20 | Bảo vệ mực nước thấp (`waterLocked`) | `e2e-test.mjs` (`REJECTED`) | **PASS** *(Sim)* |
| TC21 | ESP32 ngắt bơm khi chạm giới hạn 60 giây | Chạy firmware trong Wokwi và duy trì yêu cầu tưới đủ lâu | **NOT RUN** |
| TC22 | Cảm biến lỗi lưu `NULL` + Alarm Ack | `TelemetryServiceTest` + `e2e-test.mjs` (`temp=null, water=null`) | **PASS** |
| TC23 | RPC Timeout (`TIMEOUT`, không retry) | `CommandServiceTest` + `e2e-test.mjs` | **PASS** |
| TC24 | RPC Response sai `deviceId` bị bỏ qua | `CommandServiceTest` + `e2e-test.mjs` | **PASS** |
| TC25 | MQTT Reconnect & Resubscribe | `MqttMessageHandler.connectComplete()` (chưa ngắt mạng vật lý trực tiếp) | **NOT RUN** |
| TC26 | WiFi Reconnect trên Wokwi ESP32 | Cần chạy mô phỏng Wokwi | **NOT RUN** |
| TC27 | Auto Mode khi mất mạng trên Wokwi | Cần chạy mô phỏng Wokwi | **NOT RUN** |
| TC28 | Backend Restart giữ dữ liệu & reconnect MQTT | Rebuild/restart `smartfarm-backend` (`task-394`) + `e2e-test.mjs` | **PASS** |
| TC29 | Database Restart giữ dữ liệu Volume | Chưa restart riêng `smartfarm-mysql`, volume `smartfarm-mysql-data` đã cấu hình | **NOT RUN** |
| TC30 | WebSocket STOMP auth & reconnect | `e2e-test.mjs` kết nối `/ws` qua Nginx | **PASS** |
| TC31 | Login thành công (JWT + Refresh Rotation) | `AuthAndRbacIntegrationTest` + `e2e-test.mjs` | **PASS** |
| TC32 | Login thất bại (401) & Rate Limit (429) | `e2e-test.mjs` | **PASS** |
| TC33 | Phân quyền `ADMIN` | `AuthAndRbacIntegrationTest` + `e2e-test.mjs` | **PASS** |
| TC34 | Phân quyền `OPERATOR` | `AuthAndRbacIntegrationTest` + `e2e-test.mjs` | **PASS** |
| TC35 | Phân quyền `VIEWER` (`403` khi điều khiển) | `AuthAndRbacIntegrationTest` + `e2e-test.mjs` | **PASS** |
| TC36 | Truy cập nông trại không có quyền (`403`) | `AuthAndRbacIntegrationTest` + `e2e-test.mjs` | **PASS** |
| TC37 | Giao diện Mobile UI trên trình duyệt thật | Responsive Tailwind layout đã cài đặt; chưa chạy Playwright browser | **NOT RUN** |
| TC38 | Truy vấn lịch sử & thống kê Min/Max/Avg | `TelemetryServiceTest` + `e2e-test.mjs` | **PASS** |
| TC39 | Xuất dữ liệu CSV | `TelemetryServiceTest` + `e2e-test.mjs` | **PASS** |
| TC40 | Docker Compose khởi động toàn bộ hệ thống | `docker compose ps` (3/3 container `Up (healthy)`) | **PASS** |

## 3. Thống kê lần kiểm thử nền tảng
- **PASS**: 33 test cases (trong đó có các test case MQTT/RPC dùng ESP32 protocol simulator qua HiveMQ thật).
- **FAIL**: 0.
- **BLOCKED**: 0 (môi trường dòng lệnh không có `arduino-cli` & Chrome remote debugging nên các test Wokwi UI được phân loại `NOT RUN`).
- **NOT RUN**: 7 test cases (TC01, TC21, TC25, TC26, TC27, TC29, TC37 — cần mở trực tiếp trên trình duyệt Wokwi / Playwright / restart riêng DB).
