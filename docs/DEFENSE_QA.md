# BỘ CÂU HỎI & TRẢ LỜI BẢO VỆ LAB 3.1 (55 CÂU HỎI CHUYÊN SÂU)

## Chủ đề 1: ESP32, GPIO & Phần cứng
**Câu 1. Tại sao các cảm biến Analog (`soilA`, `soilB`, `ldr`) phải nối vào GPIO 34, 35, 32 thay vì các chân ADC2 (như GPIO 4, 12, 13, 14)?**
> Trả lời: Trên ESP32, bộ chuyển đổi tương tự-số `ADC2` bị dùng chung với module Wi-Fi. Khi Wi-Fi hoạt động (`WiFi.begin`), hàm `analogRead()` trên chân `ADC2` sẽ lỗi hoặc trả giá trị sai. Các chân `GPIO 32, 34, 35` thuộc **ADC1**, hoạt động hoàn toàn độc lập với Wi-Fi (và GPIO 34, 35 là input-only rất phù hợp cho cảm biến).

**Câu 2. Module Relay trên Wokwi kích mức nào và tại sao phải khởi tạo `digitalWrite(pin, RELAY_OFF)` trước `pinMode`?**
> Trả lời: Trong `diagram.json`, các module Relay dùng transistor PNP và `sketch.ino` định nghĩa `RELAY_ON HIGH`, `RELAY_OFF LOW`. Việc ghi `RELAY_OFF` trước hoặc ngay khi chuyển sang `OUTPUT` tránh xung nhiễu làm Relay đóng nhầm trong tích tắc lúc ESP32 vừa cấp nguồn.

**Câu 3. Tại sao lại dùng `readPercent(LIGHT_PIN, true)` (đảo thang đo) cho cảm biến quang trở LDR?**
> Trả lời: Mô-đun quang trở Wokwi xuất điện áp giảm khi cường độ ánh sáng tăng (càng sáng ADC càng nhỏ). Do đó firmware đảo `percent = 100 - percent` để giá trị `light` trên Dashboard mang ý nghĩa trực quan: % càng cao thì trời càng sáng.

**Câu 4. Cảm biến siêu âm HC-SR04 đo mực nước theo công thức nào và xử lý lỗi ra sao?**
> Trả lời: ESP32 phát xung kích `10µs` tại `TRIG (GPIO 18)` và đo độ rộng xung tại `ECHO (GPIO 19)` với timeout `30000µs`. Khoảng cách `d = duration * 0.0343 / 2.0`. Dải hợp lệ `2..400 cm`. Với bể giả lập cao `100 cm`, `waterLevel = constrain(round(100 - d), 0, 100)`. Nếu `duration == 0` hoặc ngoài dải, `waterValid = false`, `waterLevel = -1` và hệ thống lập tức khóa bơm (`waterLocked = true`).

**Câu 5. Màn hình LCD 20x4 I2C giao tiếp qua chân nào và làm sao tránh nhấp nháy màn hình?**
> Trả lời: Giao tiếp I2C địa chỉ `0x27` qua `SDA = GPIO 21`, `SCL = GPIO 22`. Để tránh nhấp nháy, firmware không gọi `lcd.clear()` mỗi giây mà dùng hàm `lcdLine()` đệm khoảng trắng cho đủ 20 ký tự và ghi đè trực tiếp từng dòng.

**Câu 6. Còi Buzzer (GPIO 33) được điều khiển theo cơ chế nào để không làm treo vòng lặp chính?**
> Trả lời: Dùng biến định thời không chặn `millis()` (`updateBuzzer()`): bật `tone(BUZZER_PIN, 1500)` trong `200ms` rồi tắt `noTone()` trong `800ms`, không dùng `delay()`.

## Chủ đề 2: Hysteresis, Auto/Manual & Bảo vệ Thiết bị
**Câu 7. Thuật toán Hysteresis là gì và mang lại lợi ích gì cho Relay?**
> Trả lời: Hysteresis (vùng trễ) dùng hai ngưỡng khác nhau để bật và tắt thiết bị (ví dụ đất `< 30%` mới bật tưới, đạt `>= 60%` mới tắt; nhiệt độ `> 35°C` bật quạt, `<= 32°C` tắt quạt). Khoảng trễ này ngăn hiện tượng Relay đóng/ngắt liên tục (chattering) khi giá trị cảm biến dao động quanh một ngưỡng đơn, giúp tăng tuổi thọ tiếp điểm cơ khí của Relay và máy bơm.

**Câu 8. Giải thích cơ chế khóa thủy lực (`VALVE_OPEN_DELAY = 500ms`) trong `applyOutputs()`.**
> Trả lời: Trước khi thay đổi trạng thái Van A hoặc Van B (`valvesChanged`), firmware luôn tắt máy bơm ngay lập tức (`setPumpOutput(false)`), sau đó mở/đóng Relay van và ghi nhận `valveReadyTime = millis()`. Máy bơm chỉ được phép bật sau khi van đã ổn định đủ `500ms` và có ít nhất 1 van đang mở. Điều này tránh hiện tượng tăng áp đột ngột (búa nước) làm vỡ ống hoặc cháy bơm khi bơm chạy với van đóng.

**Câu 9. Hệ thống bảo vệ máy bơm gồm những lớp nào?**
> Trả lời: Gồm 4 lớp bảo vệ đồng thời trong `irrigationSafe`: (1) `sensorsReady`: cảm biến đã đọc xong lần đầu; (2) `waterValid`: cảm biến HC-SR04 hoạt động bình thường; (3) `!waterLocked`: mực nước bể không dưới `15%` (và chỉ mở khóa khi phục hồi `>= 20%`); (4) `!pumpTimeout`: bơm không chạy liên tục quá `60 giây` (`MAX_PUMP_RUNTIME = 60000ms`). Ngoài ra phải có ít nhất 1 van mở mới cho phép bơm chạy.

**Câu 10. Khi đang ở chế độ Manual mà xảy ra cạn nước (`< 15%`), sau đó nước đầy lại (`>= 20%`), bơm có tự chạy tiếp không?**
> Trả lời: Không. Trong `applyOutputs()`, khi `!irrigationSafe && !autoMode`, firmware xóa toàn bộ `requestPump = requestValveA = requestValveB = false`. Khi nước đầy lại ở chế độ Manual, người vận hành phải chủ động ra lệnh tưới lại để đảm bảo an toàn, tránh bơm tự chạy bất ngờ.

**Câu 11. Làm thế nào để xóa trạng thái `pumpTimeout` sau khi bơm chạy quá 60 giây?**
> Trả lời: Người dùng gửi lệnh `RESET ALARM` (qua Serial hoặc RPC `resetAlarm`), nhưng firmware chỉ cho phép xóa `pumpTimeout = false` khi `waterValid && !waterLocked` (mực nước bể phải an toàn).

**Câu 12. Tại sao khi chuyển đổi giữa `AUTO` và `MANUAL` (`setMode`), firmware lại gọi `clearRequests()` và `setPumpOutput(false)`?**
> Trả lời: Để đưa toàn bộ đầu ra về trạng thái an toàn trước khi chuyển quyền điều khiển, tránh tình trạng thiết bị đang chạy từ chế độ cũ tiếp tục giữ nguyên ngoài ý muốn.

## Chủ đề 3: MQTT, HiveMQ & Giao thức Truyền tin
**Câu 13. Tại sao chuyển từ ThingsBoard Cloud sang HiveMQ + Spring Boot tự xây dựng?**
> Trả lời: ThingsBoard Cloud bị giới hạn số thiết bị/telemetry miễn phí, phụ thuộc vào nền tảng bên thứ ba, khó tùy biến nghiệp vụ phức tạp (như phân quyền nông trại chi tiết, audit log, lưu trữ lịch sử không giới hạn theo ý muốn). Tự xây dựng bằng HiveMQ + Spring Boot + MySQL giúp làm chủ toàn bộ dữ liệu, mã nguồn, giao thức và logic nghiệp vụ.

**Câu 14. Hệ thống sử dụng phiên bản MQTT nào và thư viện nào trên ESP32 & Java?**
> Trả lời: Giao thức **MQTT 3.1.1** qua cổng TCP `1883`. Trên ESP32 dùng `PubSubClient` kết hợp `ArduinoJson v7`; trên Java Spring Boot dùng `Eclipse Paho MQTTv3 Client (1.2.5)`.

**Câu 15. Tại sao phải sử dụng `MQTT_NAMESPACE` (`sf-lab31-9f4k2m`) trên HiveMQ Public Broker?**
> Trả lời: `broker.hivemq.com` là broker công cộng dùng chung cho toàn thế giới. Việc đặt namespace ngẫu nhiên trong cấu trúc topic `smartfarm/{namespace}/{deviceId}/...` giúp cô lập gói tin, tránh xung đột dữ liệu với các nhóm sinh viên hoặc người dùng khác trên cùng broker.

**Câu 16. Namespace ngẫu nhiên có phải là cơ chế bảo mật không?**
> Trả lời: Không! Bất kỳ ai biết hoặc quét wildcard `#` trên HiveMQ Public đều có thể đọc/ghi vào topic đó. Namespace chỉ giảm trùng lặp. Để bảo mật thật sự cần dùng HiveMQ Cloud với TLS (port `8883`), username/password và ACL từng topic.

**Câu 17. Last Will and Testament (LWT) hoạt động như thế nào trong firmware?**
> Trả lời: Khi ESP32 gọi `mqtt.connect(...)`, nó đăng ký bản tin di chúc `{"online":false,"reason":"lwt"}` trên topic `smartfarm/{ns}/{deviceId}/status` với `QoS=1, retained=true`. Nếu ESP32 mất điện hoặc rớt mạng đột ngột không gửi gói `DISCONNECT`, HiveMQ Broker tự động phát bản tin LWT này cho Backend sau khi hết thời gian `keepAlive` (`30s`), giúp Backend cập nhật trạng thái `OFFLINE` và phát cảnh báo.

**Câu 18. Tại sao lệnh điều khiển RPC (`rpc/request/{requestId}`) tuyệt đối không được đặt `retained = true`?**
> Trả lời: Nếu `retained = true`, Broker sẽ lưu giữ lệnh cũ nhất trên topic. Mỗi khi ESP32 khởi động lại hoặc kết nối lại sau mất mạng, nó sẽ nhận lại lệnh bật bơm/mở van cũ trong quá khứ và tự thực thi ngoài ý muốn — cực kỳ nguy hiểm cho thiết bị vật lý.

**Câu 19. Kích thước buffer mặc định của `PubSubClient` là bao nhiêu và firmware đã xử lý thế nào?**
> Trả lời: Mặc định `PubSubClient` chỉ có buffer `256 bytes`, không đủ chứa JSON Telemetry 26 trường (~500 bytes). Firmware đã gọi `mqtt.setBufferSize(1536)` và kiểm tra `measureJson(data) < sizeof(buffer)` trước khi gửi.

**Câu 20. Làm sao mỗi ESP32 có `MQTT Client ID` duy nhất?**
> Trả lời: Firmware lấy địa chỉ MAC phần cứng (`ESP.getEfuseMac()`) để tạo `smartfarm-<deviceId>-<mac6>`, tránh tình trạng hai thiết bị trùng Client ID đá nhau văng khỏi Broker.

## Chủ đề 4: RPC Request/Response & Chống lỗi Mạng
**Câu 21. Tại sao Backend không đánh dấu lệnh `SUCCESS` ngay sau khi gọi `mqttPublisher.publish(...)`?**
> Trả lời: `publish()` thành công chỉ chứng minh bản tin đã tới Broker (hoặc đã đẩy ra socket), chưa chứng minh ESP32 đã nhận được, chưa biết ESP32 có chấp nhận hay từ chối vì lý do an toàn (`AUTO` mode, khóa nước) hay không. Do đó Backend chỉ chuyển từ `PENDING` → `SENT`, và chỉ chuyển sang `SUCCESS` hoặc `REJECTED` khi nhận được `rpc/response/{requestId}` khớp từ chính thiết bị đó.

**Câu 22. Giải thích cơ chế chống thực thi lệnh trùng lặp (Idempotency) trên ESP32.**
> Trả lời: ESP32 lưu `16` `requestId` gần nhất vào mảng vòng `processedRequestIds[16]`. Nếu nhận lại một `requestId` đã từng xử lý (do mạng chập chờn phát lại QoS 1), ESP32 không thực thi lại hành động Relay mà chỉ trả phản hồi thông báo `duplicate: true`.

**Câu 23. Tại sao cần kiểm tra `expiresAt` trên ESP32 và làm sao ESP32 biết giờ thực tế?**
> Trả lời: Khi mất mạng lúc người dùng bấm nút bật bơm, lệnh có thể nằm chờ hoặc đến trễ sau khi hết hạn. Backend đính kèm `expiresAt` (epoch ms). Khi có Wi-Fi, ESP32 đồng bộ giờ qua NTP (`configTime(0, 0, "pool.ntp.org")`); nếu đã đồng bộ (`time > 1700000000`) và `nowMs > expiresAt`, ESP32 từ chối thực thi lệnh hết hạn.

**Câu 24. Tại sao Backend không tự động gửi lại (auto-retry) lệnh đã `TIMEOUT`?**
> Trả lời: Với lệnh điều khiển phần cứng (bật bơm, mở van), việc tự động retry sau khi hết thời gian chờ có thể kích hoạt thiết bị vào thời điểm người vận hành đã rời đi hoặc điều kiện môi trường đã thay đổi. Hệ thống chỉ ghi nhận `TIMEOUT` và để người dùng quyết định gửi lệnh mới.

**Câu 25. Điều gì xảy ra nếu có phản hồi giả mạo trên topic `rpc/response/{requestId}` nhưng sai `deviceCode`?**
> Trả lời: `CommandService.handleRpcResponse()` kiểm tra chặt `cmd.getDevice().getDeviceCode().equals(deviceCode)`. Nếu không khớp cả `requestId` và `deviceCode`, phản hồi bị bỏ qua và ghi log cảnh báo.

## Chủ đề 5: Spring Boot Backend, Threading & Telemetry
**Câu 26. Tại sao `MqttMessageHandler.messageArrived()` không gọi thẳng JPA lưu DB trên thread của Paho?**
> Trả lời: Paho MQTT sử dụng thread mạng riêng để xử lý gói tin và gửi gói `PINGREQ` giữ kết nối. Nếu thread này bị chặn bởi truy vấn MySQL chậm, kết nối MQTT có thể bị timeout và ngắt. Do đó `messageArrived()` chỉ kiểm tra kích thước & cấu trúc topic rồi đẩy tác vụ sang `ThreadPoolTaskExecutor` (`mqttMessageExecutor`).

**Câu 27. Nếu HiveMQ Broker tạm thời mất mạng khi Backend khởi động, Backend có bị crash không?**
> Trả lời: Không. `MqttConnectionManager.connect()` bắt ngoại lệ và chỉ ghi log cảnh báo + cập nhật trạng thái `DOWN` cho `MqttHealthIndicator`, đồng thời `MqttSubscriber` có tác vụ `@Scheduled` tự kết nối lại mỗi `10s`, và Paho bật `setAutomaticReconnect(true)` + `connectComplete` tự `subscribeAll()`.

**Câu 28. Tại sao khi cảm biến DHT22 hoặc HC-SR04 bị lỗi, Backend lưu `NULL` vào MySQL thay vì `0`?**
> Trả lời: Giá trị `0°C` hoặc `0%` mực nước là các số đo hợp lệ về mặt vật lý. Nếu lưu lỗi thành `0`, biểu đồ sẽ bị sụt giả tạo xuống 0 và giá trị `MIN`/`AVG` thống kê sẽ bị sai lệch hoàn toàn. Lưu `NULL` giúp SQL `MIN()`, `MAX()`, `AVG()` tự động bỏ qua bản ghi lỗi và giữ thống kê trung thực.

**Câu 29. Backend xác định thiết bị `OFFLINE` bằng cách nào?**
> Trả lời: Kết hợp 2 cơ chế: (1) Chủ động qua bản tin LWT trên topic `/status`; (2) Bị động qua `DevicePresenceService.detectOfflineDevices()` chạy mỗi `5s`, đánh dấu `OFFLINE` nếu `lastSeenAt` quá `offlineTimeoutSeconds` (mặc định `15s`, gấp 5 lần chu kỳ Telemetry `3s` của ESP32).

**Câu 30. Chống tạo cảnh báo trùng lặp (`alarms`) được thực hiện thế nào?**
> Trả lời: `AlarmService.raiseOrKeepOpen()` kiểm tra xem thiết bị đã có cảnh báo cùng `alarmType` ở trạng thái `ACTIVE` hoặc `ACKNOWLEDGED` hay chưa. Nếu đã có thì giữ nguyên bản ghi đó thay vì tạo thêm hàng trăm dòng trùng lặp mỗi 3 giây. Khi cảm biến hoặc mực nước phục hồi, `resolveOpen()` tự chuyển cảnh báo sang `RESOLVED`.

**Câu 31. Khác biệt giữa "Xác nhận đã đọc cảnh báo" trên Web và `resetAlarm` xuống ESP32 là gì?**
> Trả lời: `POST /api/v1/alarms/{id}/acknowledge` chỉ đánh dấu trên Database rằng người vận hành đã biết cảnh báo (`ACKNOWLEDGED`). Còn `resetAlarm` là lệnh RPC gửi xuống ESP32 để xóa cờ khóa phần cứng `pumpTimeout` sau khi bơm chạy quá `60s`.

## Chủ đề 6: Cơ sở dữ liệu MySQL & Flyway
**Câu 32. Tại sao tách bảng `actuator_states` khỏi bảng lịch sử `telemetry`?**
> Trả lời: Bảng `telemetry` phình to rất nhanh theo thời gian (mỗi 3 giây một dòng). Tách `actuator_states` (khóa chính là `device_id`) giúp truy vấn trạng thái hiện tại của thiết bị trên Dashboard đạt độ phức tạp `O(1)` thay vì phải `ORDER BY recorded_at DESC LIMIT 1` trên hàng triệu bản ghi.

**Câu 33. Chỉ mục (Index) nào quan trọng nhất cho truy vấn Telemetry và tại sao?**
> Trả lời: Composite index `idx_telemetry_device_recorded (device_id, recorded_at DESC)` giúp MySQL lọc nhanh theo từng thiết bị và khoảng thời gian (`BETWEEN from AND to`) cho biểu đồ Analytics, tính Min/Max/Avg và xuất CSV.

**Câu 34. Vai trò của Flyway Migration trong dự án?**
> Trả lời: Flyway đảm bảo cấu trúc bảng (`V1__init_schema.sql`) và dữ liệu nền (`V2__seed_defaults.sql`) được phiên bản hóa nhất quán trên mọi môi trường (Docker MySQL 8.4 hay H2 khi chạy JUnit test), tránh lỗi lệch schema do sửa tay Database.

## Chủ đề 7: WebSocket STOMP & React Frontend
**Câu 35. Tại sao Frontend không kết nối trực tiếp tới `broker.hivemq.com` qua MQTT over WebSocket?**
> Trả lời: Nếu để Frontend kết nối thẳng Broker, trình duyệt sẽ thấy toàn bộ topic, dễ bị giả mạo lệnh điều khiển mà không qua kiểm tra RBAC/Audit Log/Database của Spring Boot. Mọi thao tác từ React phải đi qua Backend (`REST API` + `STOMP WebSocket`), giữ kiến trúc bảo mật tập trung.

**Câu 36. Mô tả cách Frontend tải dữ liệu ban đầu và cập nhật realtime.**
> Trả lời: Khi mở trang hoặc đổi thiết bị, `useDeviceRealtime` gọi REST API (`/dashboard/summary`, `/telemetry/latest`, `/telemetry/history`) để lấy dữ liệu gốc từ MySQL, sau đó mở kết nối STOMP tới `/ws` (qua Nginx proxy) để nhận các bản tin đẩy mới nhất mà không cần polling liên tục.

**Câu 37. Nginx đóng vai trò gì trong container `smartfarm-frontend`?**
> Trả lời: Nginx vừa phục vụ file tĩnh React SPA (`try_files $uri /index.html`), vừa làm Reverse Proxy chuyển `/api/` tới `smartfarm-backend:8080` và nâng cấp kết nối HTTP Upgrade cho `/ws` (WebSocket), giúp toàn bộ ứng dụng chạy qua một cổng duy nhất `3080` không gặp lỗi CORS khi triển khai.

**Câu 38. Trang Điều khiển thiết bị xử lý trạng thái nút bấm như thế nào để tránh "lạc quan sai" (optimistic UI bug)?**
> Trả lời: Khi bấm bật Quạt, Frontend gửi `POST /commands` (nhận `202 Accepted` với trạng thái `SENT`), nút chuyển sang `"Đang chờ ESP32..."` chứ không đổi màu xanh thành công ngay. Giao diện chỉ đổi trạng thái thật khi nhận được sự kiện STOMP `/topic/commands/{id}` (`SUCCESS`) và `/topic/telemetry/{id}` từ ESP32.

**Câu 39. Trang Automation kiểm tra tính hợp lệ ngưỡng Hysteresis như thế nào?**
> Trả lời: Kiểm tra ở cả 2 tầng: Frontend (`validateHysteresisThresholds` đảm bảo `soilOn < soilOff`, `tempOff < tempOn <= 60`, `lightOn < lightOff`) và Backend (`CommandService.validateThresholdValue`) trước khi đẩy xuống ESP32, và ESP32 tự kiểm tra lại lần cuối trong `mqttCallback`.

## Chủ đề 8: Bảo mật & Phân quyền (JWT, RBAC)
**Câu 40. Refresh Token Rotation hoạt động ra sao và chống được rủi ro gì?**
> Trả lời: Mỗi lần client dùng Refresh Token để xin Access Token mới, Backend thu hồi ngay Refresh Token cũ (`revoked = true`) và cấp cặp mới. Nếu kẻ tấn công đánh cắp Refresh Token cũ và dùng lại sau khi người dùng thật đã làm mới, Backend phát hiện token đã bị thu hồi và lập tức thu hồi toàn bộ phiên của người dùng đó.

**Câu 41. WebSocket `/ws` được xác thực và phân quyền như thế nào?**
> Trả lời: `WebSocketAuthChannelInterceptor` chặn frame `CONNECT` để kiểm tra JWT `Authorization: Bearer ...` và chặn frame `SUBSCRIBE` tới `/topic/telemetry/{deviceId}` (hoặc commands/alarms/status) để xác minh người dùng thực sự thuộc nông trại sở hữu thiết bị đó.

**Câu 42. Làm thế nào để không hardcode mật khẩu Admin hay JWT Secret trong mã nguồn?**
> Trả lời: Các giá trị này được cấu hình qua biến môi trường trong `.env` (file `.env` nằm trong `.gitignore`), truyền vào container Backend qua Docker Compose. `AdminBootstrapRunner` đọc `APP_ADMIN_PASSWORD` lúc khởi động khi bảng `users` còn trống và băm bằng `BCryptPasswordEncoder(12)`.

**Câu 43. Vai trò `VIEWER` khác gì `OPERATOR` và `ADMIN`?**
> Trả lời: `VIEWER` chỉ có quyền đọc (`GET`) dữ liệu nông trại được gán, bị chặn `403 Forbidden` khi gọi `POST /commands` hoặc `POST /alarms/{id}/acknowledge`. `OPERATOR` được điều khiển thiết bị và xác nhận cảnh báo trên nông trại được gán. `ADMIN` quản trị toàn bộ hệ thống, tài khoản, thiết bị và xem Audit Log.

## Chủ đề 9: Edge Computing, Mất mạng & Docker DevOps
**Câu 44. Điều gì xảy ra nếu Spring Boot hoặc MySQL bị tắt giữa chừng khi ESP32 đang tưới?**
> Trả lời: ESP32 là lớp quyết định an toàn cuối cùng nên hoàn toàn không bị ảnh hưởng: nó vẫn đếm thời gian `MAX_PUMP_RUNTIME = 60s`, vẫn đọc mực nước HC-SR04 mỗi `0.5s` để khóa bơm nếu cạn nước (`< 15%`), vẫn chạy Hysteresis Auto Mode và hiển thị LCD/Buzzer.

**Câu 45. Trong `sketch.ino`, hàm `connectMQTT()` hay `WiFi.reconnect()` có thể gây blocking bao lâu?**
> Trả lời: Đã đặt `mqtt.setSocketTimeout(2)` (tối đa 2 giây cho socket TCP) và chỉ thử kết nối lại mỗi `RECONNECT_INTERVAL = 5000ms` thay vì thử liên tục mỗi vòng lặp. Nhờ đó vòng lặp đọc cảm biến và bảo vệ máy bơm vẫn chạy mượt mà.

**Câu 46. Tại sao Docker Compose lại không publish cổng `3306` của MySQL ra máy host?**
> Trả lời: Để giảm bề mặt tấn công (attack surface) và tránh xung đột cổng nếu máy host đã có database khác. Chỉ container `smartfarm-backend` nằm trong cùng bridge network `smartfarm-net` mới kết nối được tới `smartfarm-mysql:3306`.

**Câu 47. Tại sao chọn Multi-stage Build cho Backend và Frontend Dockerfile?**
> Trả lời: Image build chứa Maven/JDK compiler hoặc Node.js/npm rất nặng (hàng trăm MB đến >1GB). Multi-stage build chỉ copy file `.jar` (sang `eclipse-temurin:21-jre-alpine`) hoặc thư mục `dist/` (sang `nginx:1.27-alpine`), giúp image chạy nhẹ, khởi động nhanh và ít lỗ hổng bảo mật hơn.

**Câu 48. Dữ liệu MySQL có bị mất khi chạy `docker compose down` không?**
> Trả lời: Không, vì dữ liệu `/var/lib/mysql` được gắn vào Named Volume `smartfarm-mysql-data`. Dữ liệu chỉ mất nếu cố tình chạy `docker compose down -v`.

**Câu 49. Sự khác biệt giữa kiểm thử bằng script mô phỏng ESP32 qua HiveMQ và chạy trên Wokwi thật là gì?**
> Trả lời: Script E2E (`scripts/e2e-test.mjs`) kiểm chứng thật toàn bộ đường truyền qua `broker.hivemq.com:1883`, Spring Boot, MySQL, Flyway, WebSocket và Nginx Proxy; tuy nhiên phần biên dịch C++ của ESP32 và tương tác phần cứng ảo (DHT22, HC-SR04, Relay LED trên trình duyệt) chỉ được kiểm chứng đầy đủ khi chạy trực tiếp trên Wokwi Simulator.

**Câu 50. Nêu 3 hướng phát triển thực tế tiếp theo cho hệ thống Smart Farm này.**
> Trả lời: (1) Chuyển Broker sang HiveMQ Cloud TLS 8883 + xác thực chứng chỉ thiết bị; (2) Bổ sung lưu đệm Telemetry ngoại tuyến vào Flash/LittleFS trên ESP32 để đồng bộ bù khi có mạng lại; (3) Tích hợp cảm biến lưu lượng nước thật (flow sensor YF-S201) để tính chính xác lượng nước tưới tiêu thụ theo ngày.

**Câu 51. Tại sao phải validate `requestId` (`^[A-Za-z0-9_-]{1,64}$`) ở cả ESP32 và Backend?**
> Trả lời: Ngăn chặn lỗi phân tích topic MQTT hoặc chèn ký tự wildcard (`+`, `#`, `/`) gây sai định tuyến phản hồi RPC.

**Câu 52. Nếu người dùng gõ ngưỡng `soilOn = 70` trong khi `soilOff = 60` thì hệ thống xử lý thế nào?**
> Trả lời: Frontend chặn ngay tại form (`validateHysteresisThresholds`), Backend kiểm tra lại trước khi gửi MQTT (`400 Bad Request`), và ngay cả khi gửi trực tiếp gói tin MQTT sai vào Broker, ESP32 vẫn từ chối (`Invalid threshold`) và giữ nguyên ngưỡng cũ.

**Câu 53. Tại sao Backend sử dụng Spring Boot 3.4 với Java 21 và `open-in-view: false`?**
> Trả lời: Java 21 là bản LTS hỗ trợ tốt hiệu năng và record/pattern matching; tắt `open-in-view` giúp đóng kết nối DB ngay sau tầng `@Transactional` Service, không giữ JDBC connection suốt thời gian serialize JSON ở Controller.

**Câu 54. Hệ thống có ghi nhận người dùng nào đã bấm nút bật bơm lúc nào không?**
> Trả lời: Có, qua hai bảng: `command_logs` (lưu `requested_by`, `requested_by_username`, `created_at`, `status`) và `audit_logs` (lưu `action=COMMAND_SENT`, `ip_address`, `details`).

**Câu 55. Tại sao trong Analytics không hiển thị "Tổng số lít nước đã tưới"?**
> Trả lời: Vì mạch phần cứng `diagram.json` không có cảm biến lưu lượng nước; việc nhân thời gian bơm chạy với một lưu lượng giả định sẽ tạo số liệu giả không trung thực. Hệ thống chỉ hiển thị đúng những đại lượng đo được thật (`waterLevel`, `waterDistance`, `pumpRuntime`).
