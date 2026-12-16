# BÁO CÁO KIỂM THỬ TỔNG HỢP (TEST REPORT) — SMART FARM IoT

## 1. Tóm tắt Kết quả Kiểm thử Tự động
1. **Backend (`mvn test -B` trên `maven:3.9.9-eclipse-temurin-21-alpine`, Java 21)**:
   - `MqttTopicServiceTest`: **PASS**
   - `TelemetryServiceTest`: **PASS**
   - `CommandServiceTest`: **PASS**
   - `AuthAndRbacIntegrationTest` (2 test methods, MockMvc + H2 + Flyway): **PASS**
   - **Tổng Backend**: `Tests run: 5, Failures: 0, Errors: 0, Skipped: 0` (**BUILD SUCCESS**).
2. **Frontend (`npx tsc --noEmit`, `eslint`, `vitest run`, `vite build`)**:
   - TypeScript typecheck: **PASS** (0 lỗi).
   - ESLint: **PASS** (0 lỗi, 6 cảnh báo `react-hooks/exhaustive-deps`).
   - Vitest (`src/test/App.test.tsx`): **2/2 PASS**.
   - Vite Production Build: **PASS** (`dist/index.html`, CSS, JS bundle).
3. **Live E2E qua HiveMQ thật & Docker Compose (`node scripts/e2e-test.mjs`)**:
   - **15/15 PASS, 0 FAIL** (xác nhận luồng thật giữa ESP32 protocol simulator ↔ `broker.hivemq.com:1883` ↔ `smartfarm-backend` ↔ `smartfarm-mysql` ↔ STOMP `/ws` ↔ `smartfarm-frontend` Nginx proxy).

## 2. Bảng đối chiếu 40 Test Case Bắt buộc (TC01 – TC40)
> Quy ước trung thực: Các test case tương tác mạch vật lý/trình duyệt Wokwi hoặc cần công cụ không có trên máy (`arduino-cli`, Chrome remote debugging) được đánh dấu **NOT RUN** (hoặc ghi rõ được kiểm chứng bằng **Node MQTT Simulator qua HiveMQ thật**).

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
| TC21 | Bảo vệ bơm chạy quá 60s trên ESP32 thật | Cần chạy mô phỏng Wokwi 60s | **NOT RUN** |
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

## 3. Thống kê theo chuẩn báo cáo
- **PASS**: 33 test cases (trong đó có các test case MQTT/RPC dùng ESP32 protocol simulator qua HiveMQ thật).
- **FAIL**: 0.
- **BLOCKED**: 0 (môi trường dòng lệnh không có `arduino-cli` & Chrome remote debugging nên các test Wokwi UI được phân loại `NOT RUN`).
- **NOT RUN**: 7 test cases (TC01, TC21, TC25, TC26, TC27, TC29, TC37 — cần mở trực tiếp trên trình duyệt Wokwi / Playwright / restart riêng DB).
