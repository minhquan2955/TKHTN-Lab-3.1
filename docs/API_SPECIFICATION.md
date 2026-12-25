# ĐẶC TẢ REST API & WEBSOCKET — SMART FARM IoT

Base URL qua Nginx Reverse Proxy: `http://localhost:3080/api/v1` (hoặc trực tiếp Backend: `http://localhost:8080/api/v1`).
Tài liệu Swagger tương tác: `http://localhost:8080/swagger-ui.html`.

## 1. Authentication (`/api/v1/auth`)
- `POST /auth/login` — Đăng nhập `{username, password}` → trả `{accessToken, refreshToken, expiresInMs, user}` (có Rate Limit 5 lần sai / 5 phút).
- `POST /auth/refresh` — Đổi `{refreshToken}` lấy cặp token mới (Refresh Token Rotation).
- `POST /auth/logout` — Thu hồi Refresh Token hiện tại.
- `GET /auth/me` — Thông tin người dùng hiện tại.
- `POST /auth/change-password` — Đổi mật khẩu `{currentPassword, newPassword}`.

## 2. Farms & Devices (`/api/v1/farms`, `/api/v1/devices`)
- `GET /farms` — Danh sách nông trại được cấp quyền.
- `GET /farms/{id}`, `GET /farms/{id}/config` — Chi tiết nông trại & cấu hình ngưỡng Hysteresis.
- `POST /farms`, `PUT /farms/{id}`, `DELETE /farms/{id}` — Quản trị nông trại (Chỉ `ADMIN`).
- `GET /devices` — Danh sách thiết bị được cấp quyền kèm `actuatorState` mới nhất.
- `GET /devices/{id}`, `GET /devices/{id}/status` — Chi tiết & trạng thái Online/Offline.
- `GET /devices/{id}/events` — Lịch sử sự kiện Online/Offline.
- `POST /devices`, `PUT /devices/{id}`, `DELETE /devices/{id}` — Quản trị thiết bị (Chỉ `ADMIN`).

## 3. Telemetry (`/api/v1/devices/{id}/telemetry`)
- `GET /latest` — Bản ghi telemetry mới nhất (trả `204 No Content` nếu thiết bị chưa từng gửi dữ liệu).
- `GET /history?from=&to=&page=0&size=50` — Lịch sử cảm biến phân trang.
- `GET /statistics?from=&to=` — Thống kê `min`, `max`, `avg` cho 6 đại lượng + `recordCount` + `maxPumpRuntime`.
- `GET /export?from=&to=` — Tải xuống file `telemetry-device-{id}.csv`.

### Nhật ký phiên tưới

`GET /api/v1/devices/{id}/telemetry/irrigation-sessions?hours=1` yêu cầu Bearer token và quyền xem thiết bị. `hours` nhận số nguyên từ 1 đến 24, mặc định là 1. API trả một mảng tối đa 50 phiên, mới nhất trước, hoặc `[]` khi khoảng thời gian đã chọn chưa có phiên tưới.

| Trường | Ý nghĩa |
| --- | --- |
| `firstSampleId`, `zone` | ID mẫu telemetry đầu tiên của phiên và luống `A` hoặc `B`. Hai trường này nhận diện một dòng trong kết quả. |
| `autoModeAtStart` | Chế độ của ESP32 trong mẫu đầu tiên quan sát được. |
| `firstSeenAt`, `lastSeenAt` | Thời điểm backend ghi mẫu tưới đầu và cuối trong khoảng truy vấn, theo ISO 8601. |
| `stoppedAt` | Thời điểm ghi nhận dừng hoặc `null` khi phiên đang chạy hoặc chưa xác nhận kết thúc. |
| `outcome` | `RUNNING`, `STOPPED`, `LOW_WATER`, `WATER_SENSOR_ERROR`, `PUMP_TIMEOUT` hoặc `UNCONFIRMED`. |

Trang tưới tải lại danh sách khoảng 10 giây một lần. Luồng STOMP bên dưới cập nhật trạng thái bơm, van và cảm biến đang hiển thị.

## 4. Device Control / RPC (`/api/v1/devices/{id}/commands`, `/api/v1/commands`)
- `POST /devices/{id}/commands` (`ADMIN`, `OPERATOR`) — Gửi `{method, params}` → trả `202 Accepted` với `requestId` và trạng thái ban đầu `SENT`.
- `GET /devices/{id}/commands` — Lịch sử lệnh của thiết bị.
- `GET /commands` — Lịch sử lệnh toàn bộ thiết bị được phép truy cập.
- `GET /commands/{requestId}` — Tra cứu kết quả RPC.

## 5. Alarms, Dashboard, Users, Audit & Health
- `GET /alarms?status=&severity=&page=0&size=20` — Lọc cảnh báo.
- `POST /alarms/{id}/acknowledge` (`ADMIN`, `OPERATOR`) — Xác nhận đã đọc cảnh báo trên Web.
- `GET /dashboard/summary` — Số liệu tổng hợp Dashboard.
- `GET /users`, `POST /users`, `PUT /users/{id}` (`ADMIN`) — Quản lý tài khoản, vai trò, gán nông trại.
- `GET /audit-logs` (`ADMIN`) — Nhật ký thao tác bảo mật.
- `GET /health/system` (Public) — Trạng thái chi tiết Backend, MySQL, HiveMQ Broker, số thiết bị Online.

## 6. STOMP WebSocket (`/ws`)
- Kết nối: `ws://localhost:3080/ws` với STOMP CONNECT header `Authorization: Bearer <accessToken>`.
- Heartbeat: `10000ms / 10000ms`.
- Các Topic Subscribe (có kiểm tra quyền theo `farmId` trên `SUBSCRIBE`):
  - `/topic/telemetry/{deviceId}`
  - `/topic/devices/{deviceId}/status`
  - `/topic/commands/{deviceId}`
  - `/topic/alarms/{deviceId}`
  - `/topic/dashboard`
