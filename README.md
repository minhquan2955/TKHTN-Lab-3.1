# Smart Farm IoT · Vườn rau hai luống

Dự án Lab 3.1 môn Thiết kế hệ thống nhúng. ESP32 trên Wokwi đo các thông số môi trường và điều khiển quạt, đèn, phun sương, bơm và van tưới. Người dùng giám sát và điều khiển từ trình duyệt trên máy tính hoặc điện thoại, theo mục 3.1 trong `de_bai.md`.

## Vườn rau hai luống

- **Giám sát môi trường.** Xem nhiệt độ, độ ẩm không khí, độ ẩm đất A/B, ánh sáng và mực nước trên dashboard. Dữ liệu cảm biến lỗi được lưu dưới dạng `NULL`.
- **Điều khiển từ xa.** Chọn chế độ AUTO hoặc MANUAL, điều khiển thiết bị điện, tưới từng luống hoặc cả hai và theo dõi phản hồi từ ESP32.
- **Vận hành tưới theo luống.** Trang [`/irrigation`](http://localhost:3080/irrigation) hiển thị luống A · Xà lách, luống B · Cải xanh và cụm bể nước, bơm dùng chung. Nhật ký ghi nhận các phiên AUTO/MANUAL theo telemetry đã lưu, với bộ lọc 1, 6 và 24 giờ.
- **An toàn tại ESP32.** Thiết bị tự điều khiển theo vùng trễ (hysteresis), đợi 500 ms sau khi mở van, khóa bơm khi nước dưới 15%, cho phép tưới lại từ 20% và giới hạn mỗi lần chạy bơm ở 60 giây. Các kiểm tra này chạy cục bộ khi mất kết nối.

## Kiến trúc

```text
ESP32 (Wokwi) ⇄ HiveMQ (MQTT 3.1.1) ⇄ Spring Boot (Java 21) ⇄ MySQL 8.4
                                             ⇅ REST + STOMP WebSocket
                                       Nginx ⇄ React + TypeScript
```

| Thư mục | Nội dung |
| --- | --- |
| [`firmware/`](firmware/) | Sketch ESP32, mạch Wokwi, thư viện và cấu hình MQTT |
| [`backend/`](backend/) | API, xác thực, xử lý MQTT/RPC, WebSocket và Flyway |
| [`frontend/`](frontend/) | Dashboard React, điều khiển tưới và cấu hình Nginx |
| [`database/`](database/) | SQL tham chiếu. Backend quản lý schema bằng Flyway |
| [`scripts/`](scripts/) | Khởi chạy trên Windows và kiểm thử giao thức qua HiveMQ |
| [`docs/`](docs/README.md) | Hướng dẫn vận hành, đặc tả, kiểm thử và hồ sơ bảo vệ |

## Chạy nhanh

Cần Docker Desktop đang chạy, Docker Compose và trình duyệt để mở mô phỏng Wokwi. Từ thư mục gốc, mở PowerShell và tạo cấu hình nếu chưa có.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Điền `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `APP_ADMIN_PASSWORD` và `JWT_SECRET` trong `.env`. Dùng khóa JWT ngẫu nhiên có ít nhất 32 ký tự và giữ `.env` ngoài Git.

```powershell
docker compose up -d --build
docker compose ps
```

1. Đăng nhập [dashboard](http://localhost:3080) bằng `APP_ADMIN_USERNAME` và mật khẩu đã đặt khi khởi tạo cơ sở dữ liệu.
2. Nạp sketch trong repo và chạy mô phỏng theo [hướng dẫn Wokwi](firmware/README.md). Firmware và backend dùng namespace `sf-lab31-9f4k2m` với thiết bị mặc định `esp32-farm-01`.
3. Mở **Quản lý tưới tiêu**, thay đổi cảm biến trong Wokwi và quan sát trạng thái. Làm theo [kịch bản demo](docs/DEMO_SCRIPT.md) để kiểm tra AUTO, khóa cạn nước và tưới thủ công.

| Điểm truy cập | Địa chỉ mặc định |
| --- | --- |
| Dashboard | [localhost:3080](http://localhost:3080) |
| Swagger UI | [localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html) |
| Kiểm tra hệ thống | [localhost:3080/api/v1/health/system](http://localhost:3080/api/v1/health/system) |

Cách mở dashboard trên điện thoại cùng Wi-Fi, xem log và dừng dịch vụ nằm trong [hướng dẫn triển khai](docs/DEPLOYMENT.md).

## Kiểm thử và bảo vệ

- [Chạy kiểm thử tự động](docs/README.md#kiểm-thử) với Maven và npm.
- [Báo cáo kiểm thử](docs/TEST_REPORT.md) ghi kết quả kiểm thử phần mềm, phạm vi của lần kiểm thử giao thức MQTT và các bài Wokwi còn cần chạy.
- [Mục lục tài liệu](docs/README.md) dẫn tới sơ đồ hệ thống, API, GPIO, kịch bản demo và câu hỏi bảo vệ.
