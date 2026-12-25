# KIẾN TRÚC TỔNG THỂ HỆ THỐNG — SMART FARM IoT (LAB 3.1)

## 1. Kiến trúc Modular Monolith
Hệ thống chuyển đổi hoàn toàn từ ThingsBoard Cloud sang mô hình tự chủ:
- **Lớp Thiết bị Biên (Edge — ESP32 Wokwi)**: Đọc cảm biến, chạy thuật toán Hysteresis, bảo vệ máy bơm, LCD, Buzzer, giao tiếp MQTT 3.1.1.
- **Lớp Trung gian Truyền tin (Broker — HiveMQ Public)**: Truyền nhận Telemetry, RPC Request/Response, Status (LWT), Alarm theo namespace `sf-lab31-9f4k2m`.
- **Lớp Xử lý Nghiệp vụ (Backend — Java 21 Spring Boot 3.4)**: Modular Monolith (`auth`, `farm`, `device`, `mqtt`, `telemetry`, `command`, `alarm`, `audit`, `ws`).
- **Lớp Lưu trữ (Database — MySQL 8.4)**: InnoDB + Flyway Migration + Persistent Volume.
- **Lớp Trình bày (Frontend — React 18 + TypeScript + Tailwind + Nginx)**: Giao tiếp REST API và STOMP WebSocket qua Nginx Reverse Proxy (không kết nối trực tiếp MQTT Broker).

## 2. Sơ đồ Kiến trúc Hệ thống (System Architecture Diagram)
```mermaid
flowchart LR
    ESP["ESP32 Wokwi\n(sketch.ino + 6 Relays + 5 Sensors)"] <-->|"MQTT 3.1.1 (TCP 1883)"| HIVEMQ["HiveMQ Public Broker\nbroker.hivemq.com:1883"]
    HIVEMQ <-->|"Eclipse Paho MQTT Client"| BE["Java 21 Spring Boot\nModular Monolith :8080"]
    BE <-->|"Spring Data JPA + Flyway"| DB[("MySQL 8.4\nsmartfarm-mysql :3306")]
    BE <-->|"REST API + STOMP /ws"| NGINX["Nginx Reverse Proxy\nsmartfarm-frontend :3080"]
    NGINX <-->|"HTTPS/HTTP & WSS/WS"| UI["React + TypeScript\nDashboard (Browser/Mobile)"]
```

## 3. Sơ đồ Thành phần (Component Diagram)
```mermaid
flowchart TB
    subgraph Backend["Spring Boot Modular Monolith (com.smartfarm)"]
        SEC["Security & JWT\n(JwtService, RBAC, RateLimit)"]
        MQTT["MQTT Module\n(ConnectionManager, Publisher, Subscriber, 4 Handlers)"]
        TEL["Telemetry Service\n(Validate, Null-Safe, Stats, CSV)"]
        CMD["Command RPC Service\n(PendingRegistry, TimeoutService)"]
        ALM["Alarm & Presence Service\n(Deduplication, Offline Detector)"]
        WS["STOMP WebSocket\n(/ws + AuthChannelInterceptor)"]
    end
    MQTT --> TEL
    MQTT --> CMD
    MQTT --> ALM
    TEL --> WS
    CMD --> WS
    CMD --> MQTT
    ALM --> WS
```

## 4. Sơ đồ Triển khai (Deployment Diagram)
```mermaid
flowchart TB
    subgraph Host["Docker Host (Windows / Linux)"]
        subgraph Net["Docker Network: smartfarm-net"]
            FE["smartfarm-frontend\nnginx:1.27-alpine\nPort 3080:80"]
            BE["smartfarm-backend\neclipse-temurin:21-jre\nPort 8080:8080"]
            MYSQL[("smartfarm-mysql\nmysql:8.4\nVolume smartfarm-mysql-data")]
            FE -->|"/api/* & /ws"| BE
            BE -->|"JDBC 3306 (Internal Only)"| MYSQL
        end
    end
    EXT_WOKWI["Wokwi ESP32 Simulation"] <-->|"MQTT 1883"| EXT_HIVE["broker.hivemq.com:1883"]
    BE <-->|"MQTT 1883"| EXT_HIVE
```

## 5. Biểu đồ Tuần tự Luồng Telemetry (Telemetry Sequence Diagram)
```mermaid
sequenceDiagram
    participant ESP as ESP32 Wokwi
    participant HIVE as HiveMQ Broker
    participant BE as Spring Boot (Paho + Executor)
    participant DB as MySQL 8.4
    participant WS as STOMP /topic/telemetry/{id}
    participant UI as React Dashboard

    ESP->>HIVE: PUBLISH smartfarm/{ns}/esp32-farm-01/telemetry
    HIVE-->>BE: messageArrived() -> dispatch mqttMessageExecutor
    BE->>BE: Validate topic, payload size, ranges (NULL nếu lỗi)
    BE->>DB: INSERT telemetry, UPSERT actuator_states, UPDATE device ONLINE
    BE->>WS: Broadcast TelemetryResponse JSON
    WS-->>UI: Cập nhật thông số & biểu đồ realtime
```

## 6. Biểu đồ Tuần tự Luồng Điều khiển RPC (RPC Sequence Diagram)
```mermaid
sequenceDiagram
    participant UI as React Control Page
    participant BE as CommandService + MqttPublisher
    participant DB as MySQL command_logs
    participant HIVE as HiveMQ Broker
    participant ESP as ESP32 Wokwi

    UI->>BE: POST /api/v1/devices/1/commands {method, params}
    BE->>BE: Kiểm tra Role, Farm Access, Device ONLINE, Whitelist
    BE->>DB: INSERT command_logs (status = PENDING)
    BE->>HIVE: PUBLISH .../rpc/request/{requestId} (retained=false)
    BE->>DB: UPDATE status = SENT
    BE-->>UI: HTTP 202 Accepted (status = SENT)
    HIVE-->>ESP: Deliver RPC Request
    ESP->>ESP: Kiểm tra dedup, expiresAt, Auto/Manual, Safety Interlock -> Relay
    ESP->>HIVE: PUBLISH .../rpc/response/{requestId}
    HIVE-->>BE: RpcResponseHandler
    BE->>BE: Khớp requestId & deviceCode
    BE->>DB: UPDATE status = SUCCESS / REJECTED
    BE-->>UI: STOMP /topic/commands/{id} -> Cập nhật UI & Toast
```

## 7. Nhật ký phiên tưới

Trang `/irrigation` dùng hai luồng dữ liệu. Trạng thái hiện tại của bể nước, bơm và van dùng telemetry qua STOMP. Nhật ký lấy từ endpoint REST và được dựng lại từ MySQL khi truy vấn.

1. Backend kiểm tra người dùng có quyền truy cập thiết bị, rồi đọc trạng thái bơm, van và các cờ bảo vệ từ bảng `telemetry` theo thứ tự thời gian và ID bản ghi.
2. Một phiên của luống A hoặc B bắt đầu ở mẫu đầu tiên có bơm chạy và van tương ứng mở. Mẫu liên tiếp cho thấy luống ngừng tưới kết thúc phiên. Nếu mẫu dừng có cờ khóa nước hoặc giới hạn bơm, backend gắn kết quả tương ứng.
3. Khoảng trống giữa các mẫu vượt 10 giây, sự kiện thiết bị offline hoặc bộ đếm thời gian chạy bơm giảm khi vẫn thấy trạng thái tưới có thể đánh dấu phiên trước đó là `UNCONFIRMED`. Backend giữ mẫu cuối quan sát được khi thiếu thời điểm dừng.

Nhật ký chỉ phản ánh các mẫu đã lưu. Để kiểm tra vòng đời một lệnh điều khiển, tra `requestId` trong lịch sử RPC. [Hợp đồng API](API_SPECIFICATION.md#nhật-ký-phiên-tưới)

## 8. Biểu đồ Tuần tự Xác thực & Refresh Token (Authentication Sequence)
```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant BE as AuthController + JwtService
    participant DB as MySQL (users, refresh_tokens)

    U->>BE: POST /api/v1/auth/login {username, password}
    BE->>BE: Check LoginRateLimitService (<=5 fail / 5m)
    BE->>DB: Verify BCrypt passwordHash
    BE->>DB: Save SHA-256(refreshToken)
    BE-->>U: {accessToken (15m), refreshToken (7d), user}
    U->>BE: API Request + Bearer accessToken
    alt Access Token hết hạn (401)
        U->>BE: POST /api/v1/auth/refresh {refreshToken}
        BE->>DB: Revoke token cũ, phát hành cặp token mới (Rotation)
        BE-->>U: {newAccessToken, newRefreshToken}
    end
```
