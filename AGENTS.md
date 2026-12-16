# AGENTS.md — Quy tắc Kỹ thuật & Kiến trúc Hệ thống Smart Farm IoT (Lab 3.1)

## 1. Tổng quan Dự án
Hệ thống Smart Farm IoT phục vụ Bài Lab 3.1 – Thiết kế hệ thống nhúng, chuyển đổi từ nền tảng ThingsBoard Cloud sang kiến trúc tự xây dựng:
`ESP32 (Wokwi) ↔ HiveMQ Public Broker (MQTT 3.1.1) ↔ Java 21 Spring Boot ↔ MySQL 8.4 ↔ React + TypeScript Dashboard (REST + STOMP WebSocket)`.

## 2. Nguyên tắc Bất biến (Hard Constraints)
1. **Không thay đổi phần cứng Wokwi (`firmware/diagram.json`)**: Giữ nguyên toàn bộ sơ đồ chân GPIO, module Relay kích mức cao (`RELAY_ON HIGH`), cảm biến DHT22 (GPIO 15), Soil A (GPIO 34), Soil B (GPIO 35), LDR (GPIO 32), HC-SR04 (TRIG 18, ECHO 19), LCD I2C 20x4 (`0x27`, SDA 21, SCL 22), Buzzer (GPIO 33).
2. **ESP32 là lớp quyết định an toàn cuối cùng**: Toàn bộ thuật toán Hysteresis, Hydraulic Interlock (`VALVE_OPEN_DELAY = 500ms`), khóa cạn nước (`WATER_MIN = 15%`, `WATER_RECOVER = 20%`), và giới hạn chạy bơm (`MAX_PUMP_RUNTIME = 60000ms`) phải luôn chạy cục bộ trên ESP32 ngay cả khi mất WiFi/MQTT/Server.
3. **Không dùng ThingsBoard / Node.js / Mosquitto**: Giao tiếp MQTT hoàn toàn qua HiveMQ (`broker.hivemq.com:1883`) với namespace riêng `sf-lab31-9f4k2m`.
4. **Dữ liệu thật – Không Mock**: Không chèn số liệu giả trên Dashboard; khi DHT22 hoặc HC-SR04 lỗi, lưu `NULL` vào MySQL thay vì `0`.
5. **RPC An toàn & Đúng vòng đời**: Không dùng `retained=true` cho lệnh điều khiển; không đánh dấu `SUCCESS` khi mới publish MQTT; không tự động retry lệnh đã `TIMEOUT`; phản hồi RPC phải khớp cả `requestId` và `deviceId`.
6. **Bảo mật**: Không commit `.env`, không hardcode JWT Secret hay mật khẩu mặc định trong code, không log token/password. Frontend không kết nối trực tiếp tới MQTT Broker.
7. **Docker an toàn**: Không chạm vào các container khác (`parking-*`); không dùng các cổng đang chiếm (`3000`, `3100`, `8088`, `5440`, `18300`, `18443`, `18883`). Cổng mặc định Smart Farm: Frontend `3080`, Backend `8080`.

## 3. Cấu trúc Repository
- `firmware/`: Mã nguồn ESP32 C++, `diagram.json`, `libraries.txt`, `mqtt_config.h`.
- `backend/`: Modular Monolith Spring Boot 3.4 + Java 21 (`com.smartfarm`), Flyway migrations, Paho MQTT, STOMP WebSocket, JUnit 5 tests.
- `frontend/`: React 18 + Vite + TypeScript + Tailwind CSS + Recharts + Zustand + STOMP client + Nginx reverse proxy.
- `database/`: Script khởi tạo tham chiếu.
- `scripts/`: Script kiểm thử E2E qua HiveMQ thật và khởi chạy Windows PowerShell.
- `docs/`: Hồ sơ thiết kế, kiểm thử, vận hành và bảo vệ Lab bằng tiếng Việt.
