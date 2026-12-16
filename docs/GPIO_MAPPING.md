# BẢNG ÁNH XẠ CHÂN GPIO & KIỂM KÊ LINH KIỆN — SMART FARM IoT (LAB 3.1)

Tài liệu đối chiếu trực tiếp từ `firmware/sketch.ino` và `firmware/diagram.json` (trích xuất từ Wokwi project `482657005563505665`).

## 1. Bảng kiểm kê Linh kiện phần cứng (Wokwi `diagram.json`)
| ID trong Wokwi | Loại linh kiện (`type`) | Chức năng | Thuộc tính mô phỏng mặc định |
|---|---|---|---|
| `esp` | `wokwi-esp32-devkit-v1` | Vi điều khiển trung tâm Wi-Fi + GPIO | ESP32 DevKit V1 |
| `dht` | `wokwi-dht22` | Cảm biến nhiệt độ & độ ẩm không khí | `temperature: 28`, `humidity: 70` |
| `soilA` | `wokwi-potentiometer` | Giả lập cảm biến độ ẩm đất khu vực A | `value: 256` |
| `soilB` | `wokwi-potentiometer` | Giả lập cảm biến độ ẩm đất khu vực B | `value: 665` |
| `ldr` | `wokwi-photoresistor-sensor` | Cảm biến cường độ ánh sáng quang trở | `lux: 500` |
| `water` | `wokwi-hc-sr04` | Cảm biến siêu âm đo mức nước bể 100cm | `distance: 20` |
| `lcd` | `wokwi-lcd2004` | Màn hình LCD 20x4 giao tiếp I2C | `i2cAddress: 0x27` |
| `buzzer` | `wokwi-buzzer` | Còi cảnh báo sự cố (1500Hz) | `volume: 0.2` |
| `relayPump` | `wokwi-relay-module` | Relay 1 đóng ngắt máy bơm chính | `transistor: pnp` (Active HIGH) |
| `relayValveA` | `wokwi-relay-module` | Relay 2 đóng ngắt van điện từ A | `transistor: pnp` (Active HIGH) |
| `relayValveB` | `wokwi-relay-module` | Relay 3 đóng ngắt van điện từ B | `transistor: pnp` (Active HIGH) |
| `relayFan` | `wokwi-relay-module` | Relay 4 đóng ngắt quạt thông gió | `transistor: pnp` (Active HIGH) |
| `relayLamp` | `wokwi-relay-module` | Relay 5 đóng ngắt đèn chiếu sáng | `transistor: pnp` (Active HIGH) |
| `relayMist` | `wokwi-relay-module` | Relay 6 đóng ngắt hệ thống phun sương | `transistor: pnp` (Active HIGH) |
| `ledPump`..`ledMist` | `wokwi-led` + `220Ω` | 6 LED hiển thị trạng thái ngõ ra Relay | Blue, Green, Green, Red, Yellow, White |

## 2. Bảng ánh xạ chân GPIO ESP32
| Macro trong `sketch.ino` | GPIO ESP32 | Chế độ chân | Kết nối phần cứng | Ghi chú kỹ thuật |
|---|---|---|---|---|
| `DHT_PIN` | `GPIO 15` | Digital I/O | `dht:SDA` | Nguồn `3V3`, thư viện `DHT22` |
| `SOIL_A_PIN` | `GPIO 34` | Analog Input (`ADC1_CH6`) | `soilA:SIG` | Input-only, không xung đột Wi-Fi (ADC1) |
| `SOIL_B_PIN` | `GPIO 35` | Analog Input (`ADC1_CH7`) | `soilB:SIG` | Input-only, lấy trung bình 8 mẫu 12-bit |
| `LIGHT_PIN` | `GPIO 32` | Analog Input (`ADC1_CH4`) | `ldr:AO` | Đảo thang đo (`100 - percent`) để sáng mạnh = % cao |
| `TRIG_PIN` | `GPIO 18` | Digital Output | `water:TRIG` | Phát xung kích `10µs`, nguồn `VIN` |
| `ECHO_PIN` | `GPIO 19` | Digital Input | `water:ECHO` | `pulseIn` timeout `30ms`, dải đo `2..400 cm` |
| `PUMP_PIN` | `GPIO 26` | Digital Output | `relayPump:IN` | `RELAY_ON = HIGH`, `RELAY_OFF = LOW` |
| `VALVE_A_PIN` | `GPIO 27` | Digital Output | `relayValveA:IN` | Khóa liên động trước khi chạy bơm `500ms` |
| `VALVE_B_PIN` | `GPIO 25` | Digital Output | `relayValveB:IN` | Khóa liên động trước khi chạy bơm `500ms` |
| `FAN_PIN` | `GPIO 23` | Digital Output | `relayFan:IN` | Quạt thông gió |
| `LAMP_PIN` | `GPIO 16` | Digital Output | `relayLamp:IN` | Đèn chiếu sáng quang hợp |
| `MIST_PIN` | `GPIO 17` | Digital Output | `relayMist:IN` | Phun sương tạo ẩm |
| `SDA_PIN` | `GPIO 21` | I2C SDA | `lcd:SDA` | Giao tiếp màn hình LCD 20x4 địa chỉ `0x27` |
| `SCL_PIN` | `GPIO 22` | I2C SCL | `lcd:SCL` | Giao tiếp màn hình LCD 20x4 |
| `BUZZER_PIN` | `GPIO 33` | PWM / Tone Output | `buzzer:2` | Phát âm `1500Hz`, chu kỳ bíp `200ms` / nghỉ `800ms` |

## 3. Lưu ý quan trọng
- **Không dùng ADC2** cho cảm biến Analog vì module Wi-Fi trên ESP32 chiếm ADC2 khi hoạt động (`GPIO 32, 34, 35` đều thuộc **ADC1**).
- **Không có nút bấm vật lý Auto/Manual** trong `diagram.json`; việc chuyển chế độ thực hiện qua Serial Monitor (`AUTO`/`MANUAL`) hoặc MQTT RPC (`setAutoMode`).
