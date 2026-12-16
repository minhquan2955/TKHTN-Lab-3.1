# Firmware ESP32 Smart Farm IoT (Wokwi + HiveMQ)

## 1. Tổng quan chuyển đổi
Firmware được chuyển đổi từ ThingsBoard Cloud (`v1/devices/me/...`) sang **HiveMQ Public Broker** (`broker.hivemq.com:1883`) theo chuẩn MQTT 3.1.1, giữ nguyên 100% sơ đồ mạch Wokwi (`diagram.json`), GPIO, thuật toán Hysteresis, Hydraulic Interlock và bảo vệ máy bơm.

## 2. Cấu hình đồng bộ
Kiểm tra `firmware/mqtt_config.h` phải khớp với `.env` của Backend:
- `MQTT_HOST`: `broker.hivemq.com`
- `MQTT_PORT`: `1883`
- `MQTT_NAMESPACE`: `sf-lab31-9f4k2m`
- `DEVICE_ID`: `esp32-farm-01`

## 3. Các Topic MQTT sử dụng
- Publish Telemetry: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/telemetry`
- Subscribe RPC Request: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/request/+`
- Publish RPC Response: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/response/{requestId}`
- Publish Status (LWT & Online, retained): `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/status`
- Publish Alarm Events: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/alarm`

## 4. Cách chạy trên Wokwi
1. Mở project Wokwi: https://wokwi.com/projects/482657005563505665
2. Giữ nguyên `diagram.json` và `libraries.txt`.
3. Tạo tab file mới tên `mqtt_config.h` và dán nội dung `firmware/mqtt_config.h`.
4. Thay thế nội dung `sketch.ino` bằng `firmware/sketch.ino`.
5. Nhấn **Start Simulation**, kiểm tra Serial Monitor hiển thị `[MQTT] Connected to HiveMQ! RPC subscribed`.

## 5. Lưu ý an toàn & ngoại tuyến
- Khi mất Wi-Fi hoặc mất kết nối HiveMQ, ESP32 vẫn tiếp tục đọc cảm biến, chạy Auto Mode, bảo vệ mực nước thấp (`<15%` khóa, `>=20%` mở), giới hạn bơm `60s`, cập nhật LCD và Buzzer cục bộ.
- Không sử dụng `broker.hivemq.com` cho phần cứng thực tế vì không mã hóa TLS và không xác thực.
