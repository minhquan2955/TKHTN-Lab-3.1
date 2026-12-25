# Triển khai Smart Farm bằng Docker Compose

## Dịch vụ và cổng mặc định

| Dịch vụ | Cổng máy chạy Docker | Cổng trong container |
| --- | --- | --- |
| `smartfarm-frontend` | `3080` | `80` |
| `smartfarm-backend` | `8080` | `8080` |
| `smartfarm-mysql` | Chỉ truy cập trong mạng Docker | `3306` |

Nginx phục vụ dashboard và chuyển tiếp `/api/` và `/ws` tới backend. MySQL lưu dữ liệu trong volume `smartfarm-mysql-data`. Flyway chạy migration khi backend khởi động.

## Cấu hình và khởi động

Từ thư mục gốc của repo, dùng PowerShell khi Docker Desktop đang chạy.

```powershell
Get-NetTCPConnection -State Listen |
    Where-Object { $_.LocalPort -in 3080, 8080 }
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

| Biến trong `.env` | Cách cấu hình |
| --- | --- |
| `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Đặt mật khẩu riêng cho người dùng ứng dụng và MySQL root |
| `JWT_SECRET` | Dùng chuỗi ngẫu nhiên tối thiểu 32 ký tự |
| `APP_ADMIN_USERNAME`, `APP_ADMIN_PASSWORD` | Thông tin để tạo tài khoản quản trị khi bảng người dùng còn trống |
| `MQTT_BROKER_URL`, `MQTT_NAMESPACE` | Giữ `tcp://broker.hivemq.com:1883` và `sf-lab31-9f4k2m` theo cấu hình firmware |
| `COMMAND_TIMEOUT_SECONDS`, `OFFLINE_TIMEOUT_SECONDS` | Mẫu cấu hình đặt lần lượt 25 và 45 giây |

Giữ `.env` trên máy chạy ứng dụng. Khi đã có tài khoản, dùng **Cài đặt** trên dashboard để đổi mật khẩu. `APP_ADMIN_PASSWORD` trong `.env` được dùng ở bước khởi tạo.

```powershell
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:3080/api/v1/health/system
```

Đợi các dịch vụ chuyển sang `healthy`, rồi mở [dashboard](http://localhost:3080). Khởi chạy [mô phỏng Wokwi](../firmware/README.md) và chọn thiết bị mặc định `esp32-farm-01` để xem telemetry.

## Truy cập bằng điện thoại

1. Kết nối điện thoại vào cùng mạng Wi-Fi với máy chạy Docker. Trên máy tính, dùng `ipconfig` để lấy IPv4 LAN.
2. Thêm origin theo IP máy tính, ví dụ `http://192.168.1.50:3080`, vào danh sách `CORS_ALLOWED_ORIGINS` trong `.env`, sau đó chạy `docker compose up -d` để áp dụng.
3. Nếu Windows Firewall chặn kết nối, cho phép TCP `3080` trên mạng Private. Trên điện thoại, mở địa chỉ LAN vừa cấu hình và đăng nhập.

## Xem log và dừng dịch vụ

```powershell
docker compose logs --tail 100 smartfarm-backend
docker compose stop
```

`docker compose stop` dừng các container trong dự án và giữ volume dữ liệu. Để chạy lại, dùng `docker compose up -d` từ cùng thư mục.

| Triệu chứng | Kiểm tra |
| --- | --- |
| Dashboard chưa mở được | Xem `docker compose ps` và log frontend/backend. Kiểm tra cổng `3080` và `8080`. |
| Dashboard mở được nhưng thiếu telemetry | Kiểm tra `mqttStatus` trong health, Serial Monitor của Wokwi và sự thống nhất của namespace, device ID ở hai đầu. |
| Nút tưới thủ công bị khóa | Kiểm tra chế độ MANUAL, kết nối ESP32, cảm biến nước và các khóa bảo vệ hiển thị trên trang tưới. |
| Máy tính mở được nhưng điện thoại chưa vào được | Dùng IPv4 LAN của máy tính. Kiểm tra mạng Wi-Fi, origin và Firewall. |
