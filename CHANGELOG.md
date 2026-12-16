# CHANGELOG.md

## [1.0.0] - 2026-12-16
### Added
- **Firmware (`firmware/`)**: Chuyển đổi từ ThingsBoard Cloud sang HiveMQ Public Broker (`broker.hivemq.com:1883`, namespace `sf-lab31-9f4k2m`), bổ sung LWT, Client ID động theo MAC, NTP expiry check, chống trùng `requestId` (16-entry ring buffer), sự kiện cảnh báo, giữ nguyên toàn bộ GPIO và logic bảo vệ bơm/van.
- **Backend (`backend/`)**: Xây dựng hoàn chỉnh Java 21 Spring Boot 3.4.5 Modular Monolith với Flyway (`V1__init_schema.sql`, `V2__seed_defaults.sql`), MySQL 8.4, Eclipse Paho MQTT (12 class), STOMP WebSocket + Auth Interceptor, JWT + Refresh Token Rotation, RBAC (`ADMIN`/`OPERATOR`/`VIEWER`), Login Rate Limit, Swagger OpenAPI và Actuator Health.
- **Frontend (`frontend/`)**: Ứng dụng React 18 + Vite + TypeScript + Tailwind CSS gồm 13 trang tiếng Việt, Light/Dark mode, biểu đồ Recharts, STOMP realtime, Axios auto-refresh, Nginx reverse proxy.
- **DevOps & QA (`docker-compose.yml`, `.github/workflows/ci.yml`, `scripts/`)**: Đóng gói Docker Compose 3 service, script kiểm thử E2E thực tế qua HiveMQ (`scripts/e2e-test.mjs`).
- **Tài liệu (`docs/`)**: Hoàn thiện toàn bộ hồ sơ thiết kế, ERD, Sequence/Flowchart Mermaid, kiểm thử và 55 câu hỏi bảo vệ Lab 3.1.

### Fixed
- Khắc phục lỗi tie-break cùng giây trên cột `TIMESTAMP` khi truy vấn `telemetry/latest` bằng `findTopByDeviceIdOrderByRecordedAtDescIdDesc`.
- Loại bỏ flag `--default-authentication-plugin` đã bị gỡ khỏi MySQL 8.4 trong `docker-compose.yml`.
