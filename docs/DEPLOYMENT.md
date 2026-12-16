# HƯỚNG DẪN TRIỂN KHAI DOCKER COMPOSE — SMART FARM IoT

## 1. Kiến trúc Container & Cổng dịch vụ
| Service | Container | Image | Cổng Host | Cổng nội bộ | Ghi chú |
|---|---|---|---|---|---|
| MySQL 8.4 | `smartfarm-mysql` | `mysql:8.4` | Không mở ra host | `3306` | Lưu dữ liệu tại volume `smartfarm-mysql-data` |
| Backend | `smartfarm-backend` | Multi-stage Java 21 | `8080` | `8080` | Spring Boot + Paho MQTT + Flyway |
| Frontend | `smartfarm-frontend` | Multi-stage Node 22 → Nginx | `3080` | `80` | Reverse proxy `/api/` và `/ws` tới Backend |

## 2. Khởi chạy nhanh trên Windows PowerShell
```powershell
# 1. Kiểm tra các container và cổng đang dùng (đảm bảo không đụng dự án khác)
docker ps
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 3080, 8080 }

# 2. Tạo file cấu hình .env từ mẫu (nếu chưa có)
Copy-Item .env.example .env
# Mở .env và điền MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD, JWT_SECRET, APP_ADMIN_PASSWORD

# 3. Build và khởi chạy toàn bộ hệ thống
docker compose up -d --build

# 4. Kiểm tra trạng thái healthy của 3 container
docker compose ps

# 5. Xem log realtime
docker compose logs -f smartfarm-backend

# 6. Dừng hệ thống (GIỮ NGUYÊN dữ liệu trong smartfarm-mysql-data)
docker compose down
```

Hoặc chạy script tự động:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-windows.ps1
```

## 3. Truy cập từ Điện thoại trong cùng mạng LAN
1. Kiểm tra IP LAN của máy tính chạy Docker (ví dụ `192.168.1.50`) bằng lệnh `ipconfig`.
2. Thêm `http://192.168.1.50:3080` vào `CORS_ALLOWED_ORIGINS` trong `.env` và chạy `docker compose up -d`.
3. Mở Firewall Windows cho cổng TCP `3080` (chỉ trong mạng Private/LAN, không mở ra Internet).
4. Trên điện thoại cùng Wi-Fi, truy cập `http://192.168.1.50:3080`.
