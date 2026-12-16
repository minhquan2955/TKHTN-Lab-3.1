# KẾ HOẠCH TRIỂN KHAI DỰ ÁN (PROJECT PLAN) — SMART FARM IoT (LAB 3.1)

## 1. Mục tiêu
Xây dựng hoàn chỉnh hệ thống Smart Farm IoT thay thế ThingsBoard Cloud bằng nền tảng tự chủ gồm:
1. Firmware ESP32 mô phỏng trên Wokwi giao tiếp HiveMQ Public Broker (`broker.hivemq.com:1883`).
2. Backend Java 21 Spring Boot (Modular Monolith) xử lý MQTT, Telemetry, RPC, Security JWT, WebSocket STOMP.
3. Cơ sở dữ liệu MySQL 8.4 (InnoDB, Flyway migration, persistent volume).
4. Giao diện web React + Vite + TypeScript + Tailwind CSS (13 trang chức năng tiếng Việt, Light/Dark mode, responsive).
5. Triển khai đóng gói bằng Docker Compose, kiểm thử E2E qua HiveMQ thật và hoàn thiện hồ sơ bảo vệ Lab.

## 2. Kết quả phân tích hệ thống hiện tại (Wokwi Project `482657005563505665`)
- **Board**: `wokwi-esp32-devkit-v1`.
- **Cảm biến**:
  - `DHT22` (GPIO 15): Nhiệt độ & độ ẩm không khí.
  - `Soil A` (Potentiometer ADC1 GPIO 34): Độ ẩm đất khu vực A (0–100%).
  - `Soil B` (Potentiometer ADC1 GPIO 35): Độ ẩm đất khu vực B (0–100%).
  - `LDR` (Photoresistor AO ADC1 GPIO 32): Ánh sáng (đảo thang đo: % cao = sáng mạnh).
  - `HC-SR04` (TRIG GPIO 18, ECHO GPIO 19): Khoảng cách mặt nước trong bể giả lập 100 cm (`waterLevel = 100 - waterDistance`).
- **Cơ cấu chấp hành (6 Relay kích mức cao `HIGH`, transistor PNP + 6 LED chỉ thị)**:
  - Máy bơm: GPIO 26 (`PUMP_PIN`)
  - Van khu vực A: GPIO 27 (`VALVE_A_PIN`)
  - Van khu vực B: GPIO 25 (`VALVE_B_PIN`)
  - Quạt thông gió: GPIO 23 (`FAN_PIN`)
  - Đèn chiếu sáng: GPIO 16 (`LAMP_PIN`)
  - Phun sương: GPIO 17 (`MIST_PIN`)
- **Hiển thị & Cảnh báo**:
  - LCD 20x4 I2C (`0x27`): SDA GPIO 21, SCL GPIO 22.
  - Buzzer: GPIO 33 (1500Hz, bíp 200ms / nghỉ 800ms).
- **Công tắc Auto/Manual vật lý**: Không có nút nhấn vật lý trên `diagram.json`; chuyển đổi qua Serial CLI hoặc MQTT RPC.
- **Thuật toán & Ngưỡng an toàn giữ nguyên**:
  - Đất: `soilOn = 30%`, `soilOff = 60%`.
  - Nhiệt độ: `tempOn = 35.0°C`, `tempOff = 32.0°C`.
  - Ánh sáng: `lightOn = 30%`, `lightOff = 40%`.
  - Độ ẩm KK (chỉ điều khiển tự động nội bộ): `humidityOn = 40.0%`, `humidityOff = 60.0%`.
  - Bảo vệ bể nước: `WATER_MIN = 15%`, `WATER_RECOVER = 20%`.
  - Chống kẹt bơm / thủy lực: `MAX_PUMP_RUNTIME = 60000ms`, `VALVE_OPEN_DELAY = 500ms`.

## 3. Các thay đổi khi chuyển từ ThingsBoard sang HiveMQ
- Loại bỏ `ACCESS_TOKEN`, `mqtt.thingsboard.cloud`, `v1/devices/me/telemetry`, `v1/devices/me/rpc/request/+`.
- Áp dụng namespace riêng `sf-lab31-9f4k2m` và deviceId `esp32-farm-01`.
- Chuẩn hóa 5 nhóm topic:
  - `smartfarm/{namespace}/{deviceId}/telemetry`
  - `smartfarm/{namespace}/{deviceId}/rpc/request/{requestId}`
  - `smartfarm/{namespace}/{deviceId}/rpc/response/{requestId}`
  - `smartfarm/{namespace}/{deviceId}/status` (LWT + online retained)
  - `smartfarm/{namespace}/{deviceId}/alarm`
- Bổ sung trên ESP32: Client ID động theo MAC, LWT, chống thực thi lệnh trùng (`requestId` ring buffer), kiểm tra hết hạn (`expiresAt` qua NTP), validate JSON/requestId, và không ghi thông tin nhạy cảm ra Serial.

## 4. Lộ trình thực hiện
1. Hoàn thiện `firmware/` (`sketch.ino`, `mqtt_config.h`, `diagram.json`, `libraries.txt`, `README.md`).
2. Xây dựng `backend/` (Spring Boot 3.4, Java 21, Flyway, MySQL, Paho MQTT, STOMP, JWT, JUnit 5) và chạy `mvn test`.
3. Xây dựng `frontend/` (React, TypeScript, Tailwind, 13 trang, Vitest) và chạy `tsc`, `lint`, `test`, `build`.
4. Đóng gói `docker-compose.yml` và chạy kiểm thử E2E qua `broker.hivemq.com:1883`.
5. Hoàn thiện bộ tài liệu tiếng Việt trong `docs/` và báo cáo nghiệm thu.
