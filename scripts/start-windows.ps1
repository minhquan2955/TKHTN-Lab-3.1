# Script khởi chạy hệ thống Smart Farm IoT trên Windows PowerShell
$ErrorActionPreference = "Stop"

Write-Host "=== Kiểm tra Docker & Docker Compose ===" -ForegroundColor Cyan
docker version | Out-Null
docker compose version | Out-Null

if (-not (Test-Path ".env")) {
    Write-Error "Không tìm thấy file .env! Hãy sao chép .env.example thành .env và điền đầy đủ mật khẩu / JWT_SECRET."
}

Write-Host "=== Khởi chạy các container Smart Farm ===" -ForegroundColor Cyan
docker compose up -d --build

Write-Host "=== Trạng thái container ===" -ForegroundColor Green
docker compose ps

Write-Host "Truy cập Frontend Dashboard: http://localhost:3080" -ForegroundColor Yellow
Write-Host "Truy cập Swagger UI:         http://localhost:8080/swagger-ui.html" -ForegroundColor Yellow
Write-Host "Truy cập System Health:      http://localhost:8080/api/v1/health/system" -ForegroundColor Yellow
