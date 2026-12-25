# BÁO CÁO TỔNG KẾT ĐỀ TÀI LAB 3.1 — HỆ THỐNG QUẢN LÝ NÔNG TRẠI THÔNG MINH (SMART FARM IoT)

## 1. Giới thiệu đề tài
Đề tài **Smart Farm IoT · Vườn rau hai luống** thực hiện mục 3.1 của Lab Thiết kế hệ thống nhúng. Người dùng giám sát môi trường, điều khiển thiết bị điện và tưới từ xa trên máy tính hoặc điện thoại. ESP32 chạy trên Wokwi, trao đổi dữ liệu với Spring Boot qua HiveMQ. Backend lưu dữ liệu trong MySQL và phục vụ dashboard React qua REST và STOMP WebSocket.

## 2. Phân tích yêu cầu
- Giám sát realtime các thông số môi trường: nhiệt độ, độ ẩm không khí, độ ẩm đất khu vực A & B, cường độ ánh sáng, mực nước & khoảng cách mặt nước.
- Điều khiển từ xa 6 thiết bị chấp hành qua máy tính & điện thoại.
- Quản lý tưới tiêu 2 khu vực A/B kèm các lớp bảo vệ an toàn thủy lực và mực nước.
- Tự động điều khiển theo vùng trễ Hysteresis ngay cả khi mất kết nối mạng (Edge Computing).

### Sơ đồ Use Case (Use Case Diagram)
```mermaid
flowchart LR
    ADMIN["ADMIN"]
    OP["OPERATOR"]
    VIEWER["VIEWER"]
    ESP["ESP32 Wokwi"]

    UC1(["Đăng nhập & Đổi mật khẩu"])
    UC2(["Xem Dashboard, Biểu đồ & Xuất CSV"])
    UC3(["Điều khiển Thiết bị & Tưới tiêu RPC"])
    UC4(["Cấu hình Ngưỡng Hysteresis"])
    UC5(["Xác nhận Cảnh báo"])
    UC6(["Quản lý Người dùng, Nông trại, Thiết bị & Audit Log"])
    UC7(["Gửi Telemetry & Thực thi An toàn Cục bộ"])

    VIEWER --> UC1
    VIEWER --> UC2
    OP --> UC1
    OP --> UC2
    OP --> UC3
    OP --> UC4
    OP --> UC5
    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5
    ADMIN --> UC6
    ESP --> UC7
```

## 3. Cơ sở lý thuyết
- Giao thức **MQTT 3.1.1** (Publish/Subscribe, QoS 1, Retained Message, Last Will and Testament).
- Thuật toán điều khiển vòng trễ **Hysteresis** chống dao động đóng/ngắt Relay.
- Kiến trúc **Modular Monolith** trên Spring Boot 3.4 + JPA + Flyway.
- Giao tiếp hai chiều **REST API** (HTTP/JSON) và **STOMP over WebSocket**.
- Bảo mật **JWT (HS256)**, **Refresh Token Rotation**, **BCrypt**, **RBAC**.

## 4. Lựa chọn linh kiện
Giữ nguyên 100% mạch mô phỏng Wokwi (`firmware/diagram.json`): ESP32 DevKit V1, DHT22, 2 Potentiometer (Soil A/B), Photoresistor LDR, HC-SR04, LCD 20x4 I2C (`0x27`), Buzzer và 6 module Relay PNP kích mức cao kèm LED chỉ thị. Chi tiết tại [GPIO_MAPPING.md](GPIO_MAPPING.md).

## 5. Thiết kế hệ thống nhúng
Firmware sử dụng vòng lặp không chặn dựa trên `millis()`, đọc mực nước mỗi `0.5s`, cảm biến môi trường mỗi `2.5s`, cập nhật LCD 20x4 mỗi `1s`, gửi Telemetry mỗi `3s` (hoặc `250ms` khi Relay đổi trạng thái). Chi tiết tại [HARDWARE_DESIGN.md](HARDWARE_DESIGN.md).

## 6. Thiết kế phần mềm
Áp dụng mô hình Modular Monolith phân tách rõ `controller`, `service`, `repository`, `entity`, `dto`, `mqtt`, `security`, `event`, `exception`, `config` ở Backend và kiến trúc Component/Store/API/WebSocket sạch ở Frontend.

## 7. Kiến trúc tổng thể
Chi tiết các sơ đồ System Architecture, Component, Deployment, Sequence Diagrams được trình bày tại [ARCHITECTURE.md](ARCHITECTURE.md).

## 8. MQTT và HiveMQ Broker
Sử dụng `broker.hivemq.com:1883` với namespace cô lập `sf-lab31-9f4k2m` và 5 nhóm topic chuẩn hóa (`telemetry`, `rpc/request/{id}`, `rpc/response/{id}`, `status`, `alarm`). Chi tiết tại [MQTT_PROTOCOL.md](MQTT_PROTOCOL.md).

## 9. Java Spring Boot Backend
Xây dựng bằng Java 21 LTS và Spring Boot 3.4.5, gồm 15 module nghiệp vụ đầy đủ Swagger OpenAPI (`/swagger-ui.html`), Actuator (`/actuator/health`) và Global Exception Handler.

## 10. MySQL Database
Cơ sở dữ liệu `smartfarm` dùng MySQL 8.4 (InnoDB, utf8mb4) gồm 14 bảng chuẩn hóa, tách `actuator_states` khỏi `telemetry`, quản lý phiên bản bởi Flyway. Chi tiết tại [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## 11. React Dashboard
Dashboard dùng React 18, TypeScript và STOMP, hỗ trợ màn hình máy tính và điện thoại. Trang tưới tổ chức trạng thái theo luống A · Xà lách, luống B · Cải xanh, với bể và bơm dùng chung. Nhật ký hiển thị tối đa 50 phiên trong khoảng 1, 6 hoặc 24 giờ và ghi rõ khi chưa xác nhận được thời điểm kết thúc. [Hướng dẫn sử dụng](USER_GUIDE.md#tưới-vườn-rau-hai-luống)

## 12. Luồng Telemetry
ESP32 đóng gói 26 trường JSON (bỏ qua giá trị nhiệt độ/ẩm/mực nước khi cảm biến lỗi) → HiveMQ → `MqttMessageHandler` đẩy qua `mqttMessageExecutor` bất đồng bộ → `TelemetryService` lưu `NULL` cho giá trị lỗi, cập nhật `actuator_states`, kiểm tra ngưỡng cảnh báo và broadcast STOMP `/topic/telemetry/{deviceId}`.

## 13. Luồng RPC
Dashboard gửi `POST /api/v1/devices/{id}/commands`. Backend kiểm tra quyền và trạng thái `ONLINE`, sau đó lưu lệnh `PENDING` và publish MQTT với `retained=false` kèm `expiresAt`. Backend chuyển lệnh đã gửi sang `SENT`, rồi đối chiếu `requestId` và thiết bị trong phản hồi của ESP32 để cập nhật `SUCCESS` hoặc `REJECTED`. Lệnh hết `COMMAND_TIMEOUT_SECONDS` (25 giây theo mẫu triển khai) chuyển sang `TIMEOUT` và không được tự gửi lại.

## 14. Edge Computing
Toàn bộ logic an toàn cuối cùng nằm trực tiếp trên ESP32: đọc cảm biến, Hysteresis, Hydraulic Interlock (`500ms`), khóa cạn nước (`<15%` / `>=20%`) và giới hạn bơm `60s`.

## 15. Điều khiển ngoại tuyến
Khi mất Wi-Fi, mất HiveMQ hoặc tắt Spring Boot/MySQL, ESP32 tiếp tục điều khiển tự động/an toàn bình thường, cập nhật LCD & Buzzer, và tự kết nối/đồng bộ lại khi mạng phục hồi.

## 16. Bảo vệ máy bơm
Kết hợp 4 lớp: (1) Trễ mở van `500ms` trước khi cấp điện bơm; (2) Tắt bơm ngay trước khi đóng/mở van; (3) Khóa bơm khi mực nước `<15%` hoặc lỗi HC-SR04; (4) Ngắt cưỡng bức và khóa `pumpTimeout` nếu bơm chạy liên tục `>= 60s`.

## 17. Bảo mật
Triển khai JWT HS256, Refresh Token Rotation, BCrypt (cost 12), RBAC (`ADMIN`/`OPERATOR`/`VIEWER`), kiểm soát truy cập theo nông trại, Login Rate Limit (5 lần/5 phút), WebSocket JWT Auth và Audit Log. Chi tiết tại [SECURITY.md](SECURITY.md).

## 18. Kiểm thử
Bản Vườn rau hai luống đã qua kiểm thử JUnit, Vitest và build frontend. Báo cáo MQTT lưu kết quả lần kiểm thử nền tảng bằng client mô phỏng giao thức qua HiveMQ. Kiểm thử đầu cuối bản hai luống trên Wokwi và điện thoại vẫn cần thực hiện theo kịch bản demo. [Báo cáo kiểm thử](TEST_REPORT.md) · [Báo cáo MQTT](MQTT_TEST_REPORT.md)

## 19. Kết quả thực hiện
Repo cung cấp firmware, backend, dashboard và cấu hình Docker Compose. Dashboard có luồng giám sát môi trường, điều khiển thiết bị, tưới theo luống và xem nhật ký từ telemetry lưu trong MySQL.

## 20. Hạn chế
- `broker.hivemq.com:1883` là broker công cộng không có TLS/Auth (chỉ phù hợp mô phỏng Lab).
- Firmware chưa tích hợp lưu đệm Flash ngoại tuyến nên lịch sử telemetry trong khoảng thời gian rớt mạng sẽ bị khuyết.
- Máy chủ phát triển chưa cài sẵn `arduino-cli` và kết nối Chrome DevTools nên phần chạy trực tiếp firmware trên trình duyệt Wokwi cần thao tác thủ công của người dùng.

## 21. Hướng phát triển
- Nâng cấp lên HiveMQ Cloud TLS (`8883`) + chứng thực thiết bị.
- Bổ sung bộ đệm LittleFS trên ESP32 để đồng bộ bù dữ liệu lịch sử khi có mạng lại.
- Tích hợp cảm biến lưu lượng nước thật để thống kê sản lượng tưới tiêu.

## 22. Kết luận
Lab kết hợp giám sát môi trường, điều khiển thiết bị từ xa và quản lý tưới hai luống. ESP32 thực hiện các kiểm tra an toàn tại chỗ. Dashboard dùng trạng thái thiết bị quan sát được để hiển thị diễn tiến tưới và phản hồi lệnh.
