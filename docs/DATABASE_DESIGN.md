# THIẾT KẾ CƠ SỞ DỮ LIỆU MYSQL — SMART FARM IoT (LAB 3.1)

- **Hệ quản trị**: MySQL 8.4 LTS (Engine `InnoDB`, Charset `utf8mb4_unicode_ci`).
- **Quản lý phiên bản Schema**: Flyway (`V1__init_schema.sql`, `V2__seed_defaults.sql`).
- **Chính sách dữ liệu lỗi**: Khi `dhtValid = false` hoặc `waterValid = false`, các cột `temperature`, `humidity`, `water_level`, `water_distance` lưu giá trị `NULL` (tuyệt đối không lưu `0` gây sai lệch thống kê).

## 1. Sơ đồ Thực thể Liên kết (ERD)
```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    users ||--o{ refresh_tokens : owns
    users ||--o{ farms : owns
    users ||--o{ farm_members : joins
    farms ||--o{ farm_members : includes
    farms ||--|| farm_configs : configures
    farms ||--o{ devices : contains
    devices ||--|| actuator_states : current_snapshot
    devices ||--o{ telemetry : records
    devices ||--o{ command_logs : receives
    devices ||--o{ alarms : triggers
    devices ||--o{ device_events : logs
    users ||--o{ command_logs : requests
    users ||--o{ alarms : acknowledges
    users ||--o{ audit_logs : generates

    users {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        boolean enabled
    }
    farms {
        bigint id PK
        varchar name
        bigint owner_id FK
    }
    devices {
        bigint id PK
        bigint farm_id FK
        varchar device_code UK
        varchar status
        timestamp last_seen_at
    }
    telemetry {
        bigint id PK
        bigint device_id FK
        double temperature
        double humidity
        int soil_a
        int soil_b
        int light_level
        int water_level
        double water_distance
        timestamp recorded_at
    }
    actuator_states {
        bigint device_id PK,FK
        boolean pump_state
        boolean valve_a_state
        boolean valve_b_state
        boolean auto_mode
        boolean water_locked
    }
    command_logs {
        bigint id PK
        varchar request_id UK
        bigint device_id FK
        varchar method
        varchar status
        timestamp created_at
    }
    alarms {
        bigint id PK
        bigint device_id FK
        varchar alarm_type
        varchar severity
        varchar status
    }
```

## 2. Danh sách 14 bảng và Chỉ mục tối ưu
1. `users`: Lưu thông tin tài khoản, `password_hash` chuẩn BCrypt (strength 12).
2. `roles`: 3 vai trò chuẩn (`ROLE_ADMIN`, `ROLE_OPERATOR`, `ROLE_VIEWER`).
3. `user_roles`: Liên kết N-N giữa `users` và `roles`.
4. `refresh_tokens`: Lưu `token_hash` (SHA-256) phục vụ Refresh Token Rotation và thu hồi phiên. Index `idx_refresh_tokens_user_revoked`.
5. `farms`: Danh sách nông trại và `owner_id`.
6. `farm_members`: Phân quyền tài nguyên nông trại cho OPERATOR / VIEWER.
7. `devices`: Quản lý thiết bị ESP32 (`device_code` unique, `status` ONLINE/OFFLINE, `last_seen_at`). Index `idx_devices_farm_status`.
8. `telemetry`: Chuỗi thời gian cảm biến và trạng thái Relay. Index composite `idx_telemetry_device_recorded(device_id, recorded_at DESC)` giúp truy vấn lịch sử, thống kê Min/Max/Avg và xuất CSV tốc độ cao.
9. `actuator_states`: Tách riêng trạng thái hiện tại mới nhất của mỗi thiết bị (`device_id` PK) tránh quét bảng `telemetry` lớn.
10. `command_logs`: Nhật ký RPC (`request_id` unique, `status`, `response_payload`, `expires_at`). Index `idx_command_logs_device_created` và `idx_command_logs_status_expires`.
11. `alarms`: Cảnh báo hệ thống có chống trùng lặp theo `(device_id, alarm_type, status)`. Index `idx_alarms_device_type_status`.
12. `farm_configs`: Ngưỡng Hysteresis (`soil_on/off`, `temp_on/off`, `light_on/off`) và giới hạn an toàn tham chiếu.
13. `device_events`: Nhật ký chuyển trạng thái `DEVICE_ONLINE` / `DEVICE_OFFLINE`. Index `idx_device_events_device_created`.
14. `audit_logs`: Nhật ký thao tác bảo mật (đăng nhập, gửi lệnh, xác nhận cảnh báo, quản trị người dùng). Index `idx_audit_logs_created`.

## 3. Dữ liệu nhật ký phiên tưới

Backend dựng phiên theo luống khi có truy vấn. Nguồn chính là `telemetry`, gồm trạng thái bơm và hai van, cờ bảo vệ, chế độ, bộ đếm bơm và thời điểm ghi nhận. Bảng `device_events` cung cấp các mốc `DEVICE_OFFLINE` để nhận diện khoảng gián đoạn.

Truy vấn giới hạn theo thiết bị và khoảng tối đa 24 giờ, sử dụng các chỉ mục thời gian hiện có. Các bản ghi telemetry cũ trong khoảng truy vấn có thể xuất hiện ngay trong nhật ký sau khi cập nhật ứng dụng. Tính năng dùng schema Flyway hiện tại. [Quy tắc dựng phiên](ARCHITECTURE.md#7-nhật-ký-phiên-tưới)
