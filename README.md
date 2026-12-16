# Smart Farm IoT Full-Stack System (Lab 3.1)

Hệ thống quản lý nông trại thông minh chuyển đổi hoàn toàn từ ThingsBoard Cloud sang kiến trúc tự chủ:
**ESP32 (Wokwi) ↔ HiveMQ Public Broker (MQTT 3.1.1) ↔ Java 21 Spring Boot ↔ MySQL 8.4 ↔ React + TypeScript Dashboard**.

## Kiến trúc & Công nghệ
- **Embedded (`firmware/`)**: ESP32 Arduino C++, Wokwi `diagram.json`, giữ nguyên 100% chân GPIO, thuật toán Hysteresis, Hydraulic Interlock (`500ms`), khóa cạn nước (`<15%` / `>=20%`) và giới hạn bơm (`60s`).
- **MQTT Broker**: HiveMQ Public (`broker.hivemq.com:1883`), namespace cô lập `sf-lab31-9f4k2m`.
- **Backend (`backend/`)**: Java 21 LTS, Spring Boot 3.4.5 (Modular Monolith), Spring Security + JWT + Refresh Token Rotation, RBAC (`ADMIN`/`OPERATOR`/`VIEWER`), Eclipse Paho MQTT, STOMP WebSocket, Flyway + MySQL 8.4, Swagger OpenAPI.
- **Frontend (`frontend/`)**: React 18, Vite, TypeScript, Tailwind CSS, Recharts, Zustand, Axios, STOMP Client, 13 trang chức năng tiếng Việt, Light/Dark mode, Nginx Reverse Proxy.
- **DevOps**: Docker Compose (`smartfarm-mysql`, `smartfarm-backend`, `smartfarm-frontend`), GitHub Actions CI.

## Khởi chạy nhanh (Windows PowerShell)
```powershell
Copy-Item .env.example .env
# Cập nhật mật khẩu & JWT_SECRET trong .env
docker compose up -d --build
docker compose ps
```

## Địa chỉ truy cập
- **Frontend Dashboard**: http://localhost:3080
- **Backend API**: http://localhost:8080/api/v1
- **Swagger UI**: http://localhost:8080/swagger-ui.html
- **System Health**: http://localhost:3080/api/v1/health/system

## Tài liệu chi tiết (`docs/`)
- [Kế hoạch dự án](docs/PROJECT_PLAN.md)
- [Kiến trúc hệ thống & Sequence Diagrams](docs/ARCHITECTURE.md)
- [Thiết kế nhúng & Edge Computing](docs/HARDWARE_DESIGN.md)
- [Bảng ánh xạ GPIO & Linh kiện](docs/GPIO_MAPPING.md)
- [Đặc tả giao thức MQTT](docs/MQTT_PROTOCOL.md)
- [Thiết kế CSDL MySQL & ERD](docs/DATABASE_DESIGN.md)
- [Đặc tả REST API & WebSocket](docs/API_SPECIFICATION.md)
- [Bảo mật hệ thống](docs/SECURITY.md)
- [Hướng dẫn triển khai](docs/DEPLOYMENT.md)
- [Hướng dẫn sử dụng Web](docs/USER_GUIDE.md)
- [Kế hoạch & Báo cáo kiểm thử](docs/TEST_REPORT.md)
- [Báo cáo tổng kết 22 chương](docs/FINAL_REPORT.md)
- [55 Câu hỏi & Trả lời bảo vệ Lab](docs/DEFENSE_QA.md)
