# Chạy firmware ESP32 trên Wokwi

ESP32 chạy mô phỏng mạch [`diagram.json`](diagram.json) và gửi telemetry qua HiveMQ. Xem [hướng dẫn triển khai](../docs/DEPLOYMENT.md) để chạy backend và dashboard nhận dữ liệu.

## Cấu hình đồng bộ
Kiểm tra `firmware/mqtt_config.h` phải khớp với `.env` của Backend:
- `MQTT_HOST`: `broker.hivemq.com`
- `MQTT_PORT`: `1883`
- `MQTT_NAMESPACE`: `sf-lab31-9f4k2m`
- `DEVICE_ID`: `esp32-farm-01`

## Các topic MQTT
- Publish Telemetry: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/telemetry`
- Subscribe RPC Request: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/request/+`
- Publish RPC Response: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/response/{requestId}`
- Publish Status (LWT & Online, retained): `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/status`
- Publish Alarm Events: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/alarm`

## Chạy trên Wokwi

1. Mở [project Wokwi của mạch](https://wokwi.com/projects/482657005563505665). Nếu chỉ có quyền xem, tạo bản sao để nạp mã.
2. Dùng sơ đồ và thư viện từ [`diagram.json`](diagram.json) và [`libraries.txt`](libraries.txt) trong repo. Nạp [`sketch.ino`](sketch.ino) và tạo hoặc cập nhật tab [`mqtt_config.h`](mqtt_config.h).
3. Nhấn **Start Simulation**. Trên Serial Monitor, kiểm tra dòng `[MQTT] Connected to HiveMQ! RPC subscribed`.
4. Trên dashboard, chọn `esp32-farm-01`, đổi một thông số cảm biến và quan sát giá trị cập nhật. [Kịch bản demo hai luống](../docs/DEMO_SCRIPT.md)

## An toàn và vận hành ngoại tuyến
- Khi mất Wi-Fi hoặc mất kết nối HiveMQ, ESP32 vẫn tiếp tục đọc cảm biến, chạy Auto Mode, bảo vệ mực nước thấp (`<15%` khóa, `>=20%` mở), giới hạn bơm `60s`, cập nhật LCD và Buzzer cục bộ.
- Không sử dụng `broker.hivemq.com` cho phần cứng thực tế vì không mã hóa TLS và không xác thực.
