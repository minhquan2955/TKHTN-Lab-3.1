# BÁO CÁO KIỂM THỬ GIAO THỨC MQTT — SMART FARM IoT

Tài liệu lưu lần kiểm thử nền tảng bằng client mô phỏng giao thức ESP32 qua broker HiveMQ thật. Xem [báo cáo kiểm thử tổng hợp](TEST_REPORT.md) để biết trạng thái kiểm thử của bản Vườn rau hai luống và các ca Wokwi cần chạy.

- **Broker thực tế**: `tcp://broker.hivemq.com:1883` (HiveMQ Public Broker, MQTT 3.1.1)
- **Namespace kiểm thử**: `sf-lab31-9f4k2m`
- **Device Code**: `esp32-farm-01`
- **Backend Client ID quan sát được**: `smartfarm-backend-b74c7e6e`
- **Phương pháp kiểm thử**:
  1. **JUnit 5 Unit/Service Tests** (`MqttTopicServiceTest`, `TelemetryServiceTest`, `CommandServiceTest`): Kiểm thử logic phân tích topic, từ chối namespace sai, lưu `NULL` cho cảm biến lỗi, khớp `deviceCode` và timeout RPC.
  2. **Kiểm thử E2E thực tế qua HiveMQ (`scripts/e2e-test.mjs`)**: Dùng client MQTT Node.js đóng vai trò node mô phỏng giao thức ESP32 kết nối trực tiếp tới `broker.hivemq.com:1883`, trao đổi gói tin thật với container `smartfarm-backend`.
  3. **Lưu ý trung thực**: Phần biên dịch C++ trên `arduino-cli` và chạy mô phỏng trên trình duyệt Wokwi chưa thực hiện được trực tiếp trong môi trường dòng lệnh do host chưa cài `arduino-cli` và Chrome DevTools remote debugging chưa bật.

## Kết quả quan sát thực tế qua `broker.hivemq.com:1883`
| Hạng mục kiểm thử | Topic / Cơ chế | Kết quả thực tế | Trạng thái |
|---|---|---|---|
| Kết nối Backend → HiveMQ | `smartfarm-backend-b74c7e6e` | `mqttStatus: "UP"`, `mqttLastError: null` | **PASS** |
| Kết nối Simulator → HiveMQ | `sim-esp32-e2e-*` | Kết nối QoS 1 thành công, subscribe `rpc/request/+` | **PASS** |
| Luồng Status Online | `.../esp32-farm-01/status` | Cập nhật thiết bị `ONLINE` | **PASS** |
| Luồng Telemetry hợp lệ | `.../esp32-farm-01/telemetry` | Lưu MySQL (`temp=29.5`), đẩy STOMP `/topic/telemetry/1` | **PASS** |
| Luồng Telemetry cảm biến lỗi | `dhtValid:false`, `waterValid:false` | Lưu `temperature=null`, `waterLevel=null` (không ghi `0`) + tạo Alarm | **PASS** |
| RPC Điều khiển & Ngưỡng | `.../rpc/request/{id}` (`retained=false`) → `rpc/response/{id}` | `setAutoMode`, `setFan`, `setLamp`, `setMist`, `setValveA`, `setPump`, `irrigateA/B/Both`, `stopWater`, `allOff`, `setSoilOn` → `SUCCESS` | **PASS** |
| Từ chối do khóa mực nước | `waterLocked: true` + `irrigateA` | Simulator trả `success:false`, Backend lưu `REJECTED` | **PASS** |
| Chống giả mạo `deviceCode` | `.../other-device-99/rpc/response/{id}` | Backend bỏ qua phản hồi sai thiết bị, chờ phản hồi thật | **PASS** |
| RPC Timeout | Không gửi `rpc/response` | Backend chuyển lệnh sang `TIMEOUT` khi quá hạn, không auto-retry | **PASS** |
| Kiểm tra Topic sai Namespace | `MqttTopicServiceTest` | `smartfarm/wrong-ns/...` và `v1/devices/me/...` bị từ chối | **PASS** |
