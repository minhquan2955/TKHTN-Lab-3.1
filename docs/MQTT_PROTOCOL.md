# ĐẶC TẢ GIAO THỨC MQTT — SMART FARM IoT (HIVEMQ)

## 1. Thông số kết nối Broker
- **Broker mô phỏng Wokwi**: `broker.hivemq.com` (`tcp://broker.hivemq.com:1883`)
- **Phiên bản giao thức**: MQTT `3.1.1`
- **Namespace dự án**: `sf-lab31-9f4k2m` (đồng bộ giữa `firmware/mqtt_config.h` và `.env`)
- **Device ID mặc định**: `esp32-farm-01`
- **Tùy chọn nâng cấp Production**: HiveMQ Cloud TLS (`ssl://...:8883`) kèm `MQTT_USERNAME` và `MQTT_PASSWORD`.

## 2. Cấu trúc Topic
| Hướng | Topic | QoS | Retained | Mục đích |
|---|---|---|---|---|
| ESP32 → Backend | `smartfarm/{ns}/{deviceId}/telemetry` | 1 | `false` | Dữ liệu cảm biến & trạng thái 6 relay |
| Backend → ESP32 | `smartfarm/{ns}/{deviceId}/rpc/request/{requestId}` | 1 | **`false`** | Lệnh điều khiển từ xa (tuyệt đối không retain) |
| ESP32 → Backend | `smartfarm/{ns}/{deviceId}/rpc/response/{requestId}` | 1 | `false` | Phản hồi kết quả thực thi RPC |
| ESP32 → Backend | `smartfarm/{ns}/{deviceId}/status` | 1 | `true` | Trạng thái `online: true` và Last Will (`online: false`) |
| ESP32 → Backend | `smartfarm/{ns}/{deviceId}/alarm` | 1 | `false` | Sự kiện chuyển đổi trạng thái cảnh báo |

- ESP32 Subscribe: `smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/request/+`
- Backend Subscribe:
  - `smartfarm/sf-lab31-9f4k2m/+/telemetry`
  - `smartfarm/sf-lab31-9f4k2m/+/rpc/response/+`
  - `smartfarm/sf-lab31-9f4k2m/+/status`
  - `smartfarm/sf-lab31-9f4k2m/+/alarm`

## 3. Payload Telemetry (26 trường + `deviceId`)
Khi `dhtValid == false`, ESP32 không gửi `temperature` và `humidity` (Backend lưu `NULL`). Khi `waterValid == false`, ESP32 không gửi `waterLevel` và `waterDistance` (Backend lưu `NULL`).

```json
{
  "deviceId": "esp32-farm-01",
  "temperature": 28.0,
  "humidity": 70.0,
  "soilA": 25,
  "soilB": 65,
  "light": 76,
  "waterLevel": 79,
  "waterDistance": 20.0,
  "pump": true,
  "valveA": true,
  "valveB": false,
  "fan": false,
  "lamp": false,
  "mist": false,
  "autoMode": true,
  "waterLocked": false,
  "pumpTimeout": false,
  "alarmActive": false,
  "dhtValid": true,
  "waterValid": true,
  "soilOn": 30,
  "soilOff": 60,
  "tempOn": 35.0,
  "tempOff": 32.0,
  "lightOn": 30,
  "lightOff": 40,
  "pumpRuntime": 4,
  "wifiRSSI": -55
}
```

## 4. Giao thức RPC Request / Response
### 4.1. Command Request (`.../rpc/request/{requestId}`)
```json
{
  "method": "setFan",
  "params": true,
  "expiresAt": 1765880000000
}
```
Danh sách `method` được hỗ trợ đồng bộ giữa Firmware và Backend:
- Chế độ & An toàn: `setAutoMode` (bool), `allOff` (bool), `stopWater` (bool), `resetAlarm` (bool), `muteAlarm` (bool)
- Điều khiển từng Relay (yêu cầu `autoMode == false`): `setPump`, `setValveA`, `setValveB`, `setFan`, `setLamp`, `setMist` (bool)
- Tưới nhanh theo khu vực (yêu cầu `autoMode == false` & an toàn nước): `irrigateA`, `irrigateB`, `irrigateBoth` (bool)
- Cấu hình ngưỡng Hysteresis: `setSoilOn`, `setSoilOff`, `setTempOn`, `setTempOff`, `setLightOn`, `setLightOff` (number)
- Getter đồng bộ trên Firmware: `getPump`, `getValveA`, `getValveB`, `getFan`, `getLamp`, `getMist`, `getAutoMode`

### 4.2. Command Response (`.../rpc/response/{requestId}`)
```json
{
  "requestId": "cmd-a1b2c3d4e5f6",
  "method": "setFan",
  "success": true,
  "message": "OK",
  "pump": false,
  "valveA": false,
  "valveB": false,
  "fan": true,
  "lamp": false,
  "mist": false,
  "autoMode": false,
  "alarmActive": false,
  "waterLocked": false,
  "pumpTimeout": false
}
```

## 5. Vòng đời trạng thái Lệnh RPC
`PENDING` (khởi tạo DB) → `SENT` (publish MQTT thành công, chưa coi là thành công) → `SUCCESS` (ESP32 trả `success:true`) hoặc `REJECTED` (ESP32 trả `success:false`) hoặc `FAILED` (lỗi publish MQTT) hoặc `TIMEOUT` (quá hạn 10s, không tự động retry).

## 6. Cảnh báo bảo mật HiveMQ Public
HiveMQ Public (`broker.hivemq.com:1883`) không có mã hóa TLS và không xác thực người dùng. Namespace `sf-lab31-9f4k2m` chỉ giúp tránh đụng độ dữ liệu với sinh viên khác trong bài Lab, hoàn toàn không phải cơ chế bảo mật. Không sử dụng broker công cộng cho nông trại thực tế.
