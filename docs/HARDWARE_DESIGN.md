# THIẾT KẾ HỆ THỐNG NHÚNG & ĐIỀU KHIỂN CỤC BỘ (HARDWARE & EDGE DESIGN)

## 1. Kiến trúc vòng lặp không chặn (Non-blocking Loop)
ESP32 không sử dụng `delay()` dài trong `loop()` (chỉ `delay(5)` cuối vòng lặp) mà dùng bộ định thời `millis()` cho từng tác vụ:
- `WATER_INTERVAL = 500 ms`: Đọc mực nước HC-SR04 nhanh để kịp thời bảo vệ bơm.
- `SENSOR_INTERVAL = 2500 ms`: Đọc DHT22, Soil A, Soil B, LDR.
- `LCD_INTERVAL = 1000 ms`: Luân phiên 2 trang LCD 20x4 mỗi 4 giây (chống nhấp nháy bằng ghi đủ 20 ký tự).
- `SERIAL_INTERVAL = 5000 ms`: Xuất log chẩn đoán ra Serial Monitor (không in thông tin xác thực).
- `MQTT_INTERVAL = 3000 ms`: Gửi Telemetry định kỳ (hoặc gửi sớm sau `250 ms` khi trạng thái Relay thay đổi).
- `RECONNECT_INTERVAL = 5000 ms`: Thử kết nối lại Wi-Fi / HiveMQ mỗi 5 giây khi mất mạng.

## 2. Thuật toán Hysteresis (Chế độ Auto)
Tránh đóng/ngắt Relay liên tục khi giá trị cảm biến dao động quanh ngưỡng:
- Độ ẩm đất A & B: Bật van khi `< soilOn (30%)`, tắt van khi `>= soilOff (60%)`. Bơm yêu cầu chạy khi `requestValveA || requestValveB`.
- Nhiệt độ: Bật quạt khi `> tempOn (35.0°C)`, tắt quạt khi `<= tempOff (32.0°C)`. Nếu `!dhtValid`, tự tắt quạt.
- Độ ẩm không khí: Bật phun sương khi `< humidityOn (40.0%)`, tắt khi `>= humidityOff (60.0%)`. Nếu `!dhtValid`, tự tắt phun sương.
- Ánh sáng: Bật đèn khi `< lightOn (30%)`, tắt khi `>= lightOff (40%)`.

```mermaid
flowchart TD
    A["Bắt đầu processAutoMode()"] --> B{"autoMode && sensorsReady?"}
    B -- "Không" --> Z["Thoát"]
    B -- "Có" --> C{"soilA < soilOn?"}
    C -- "Có" --> C1["requestValveA = true"]
    C -- "Không" --> C2{"soilA >= soilOff?"}
    C2 -- "Có" --> C3["requestValveA = false"]
    C2 -- "Không" --> D["Giữ nguyên requestValveA"]
    C1 --> E["Tương tự cho soilB -> requestValveB"]
    C3 --> E
    D --> E
    E --> F["requestPump = requestValveA || requestValveB"]
    F --> G{"dhtValid?"}
    G -- "Có" --> H["Hysteresis Fan (tempOn/Off) & Mist (humidityOn/Off)"]
    G -- "Không" --> I["Tắt requestFan & requestMist"]
    H --> J["Hysteresis Lamp (lightOn/Off)"]
    I --> J
    J --> Z
```

## 3. Lưu đồ Chế độ Thủ công (Manual Mode)
```mermaid
flowchart TD
    M1["Nhận lệnh từ Serial hoặc MQTT RPC"] --> M2{"Lệnh hệ thống? (setAutoMode / allOff / stopWater / resetAlarm / muteAlarm)"}
    M2 -- "Có" --> M3["Thực thi ngay kể cả khi đang AUTO"]
    M2 -- "Không" --> M4{"autoMode == true?"}
    M4 -- "Có" --> M5["Từ chối: Switch to MANUAL first"]
    M4 -- "Không" --> M6{"Lệnh tưới / bơm / van?"}
    M6 -- "Không (Fan/Lamp/Mist)" --> M7["Cập nhật requestFan/Lamp/Mist"]
    M6 -- "Có" --> M8{"irrigationSafe?"}
    M8 -- "Không" --> M9["Từ chối: Irrigation locked"]
    M8 -- "Có" --> M10{"setPump(true) mà chưa mở van?"}
    M10 -- "Có" --> M11["Từ chối: Open valve first"]
    M10 -- "Không" --> M12["Cập nhật requestValveA/B/Pump -> applyOutputs()"]
```

## 4. Lưu đồ Bảo vệ Máy bơm & Khóa Thủy lực (Hydraulic Interlock)
```mermaid
flowchart TD
    P1["applyOutputs()"] --> P2{"pumpState && now - pumpStartTime >= 60000ms?"}
    P2 -- "Có" --> P3["pumpTimeout = true (Cảnh báo quá giờ)"]
    P2 -- "Không" --> P4["Kiểm tra irrigationSafe = sensorsReady && waterValid && !waterLocked && !pumpTimeout"]
    P3 --> P4
    P4 --> P5{"!irrigationSafe && !autoMode?"}
    P5 -- "Có" --> P6["Hủy lệnh tưới Manual (không tự chạy lại khi hết lỗi)"]
    P5 -- "Không" --> P7["Tính desiredValveA, desiredValveB, desiredPump"]
    P6 --> P7
    P7 --> P8{"!desiredPump || valvesChanged?"}
    P8 -- "Có" --> P9["Tắt bơm NGAY trước khi đổi van"]
    P8 -- "Không" --> P10{"valvesChanged?"}
    P9 --> P10
    P10 -- "Có" --> P11["Xuất GPIO Van A/B & đặt valveReadyTime = millis()"]
    P10 -- "Không" --> P12{"desiredPump && millis() - valveReadyTime >= 500ms?"}
    P11 --> P12
    P12 -- "Có" --> P13["Bật Relay Máy bơm (setPumpOutput true)"]
    P12 -- "Không" --> P14["Cập nhật Fan/Lamp/Mist & Alarm/Buzzer"]
    P13 --> P14
```

## 5. Lưu đồ Khôi phục kết nối MQTT (Reconnection)
```mermaid
flowchart TD
    N1["processNetwork()"] --> N2{"WiFi.status() == WL_CONNECTED?"}
    N2 -- "Không" --> N3["Ngắt MQTT nếu đang kết nối; mỗi 5s gọi WiFi.reconnect()"]
    N2 -- "Có" --> N4{"Mới kết nối lại WiFi?"}
    N4 -- "Có" --> N5["Bật NTP configTime(); cho phép thử MQTT ngay"]
    N4 -- "Không" --> N6{"!mqtt.connected() && >= 5s?"}
    N5 --> N6
    N6 -- "Có" --> N7["connectMQTT() với ClientID theo MAC + LWT retained"]
    N7 -- "Thành công" --> N8["Subscribe rpc/request/+; Publish status online; telemetryPending=true"]
    N7 -- "Thất bại" --> N9["Ghi mã lỗi state, đợi chu kỳ 5s tiếp theo"]
    N6 -- "Đã kết nối" --> N10["mqtt.loop() + publishAlarmEvents() + sendTelemetry()"]
```

## 6. Lưu đồ Điều khiển Ngoại tuyến (Offline Edge Control)
```mermaid
flowchart LR
    O1["Mất Wi-Fi / HiveMQ / Server"] --> O2["processNetwork() chỉ thử reconnect không chặn"]
    O2 --> O3["ESP32 tiếp tục loop() mỗi 5ms"]
    O3 --> O4["Đọc HC-SR04 (0.5s) & Cảm biến (2.5s)"]
    O4 --> O5["Chạy Auto Mode (Hysteresis) hoặc giữ trạng thái Manual an toàn"]
    O5 --> O6["Chạy applyOutputs(): Khóa nước <15%, Timeout 60s, Interlock 500ms"]
    O6 --> O7["Cập nhật LCD 20x4 + Buzzer + Serial CLI"]
    O7 --> O8["Khi mạng phục hồi: Resubscribe + gửi Telemetry đồng bộ Dashboard"]
```
*Lưu ý*: Firmware hiện chưa dùng bộ nhớ đệm Flash/LittleFS để lưu lịch sử Telemetry khi mất mạng, do đó dữ liệu lịch sử trong khoảng thời gian mất kết nối sẽ không có trên MySQL sau khi có mạng lại.
