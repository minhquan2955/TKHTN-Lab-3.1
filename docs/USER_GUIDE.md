# Sử dụng dashboard Smart Farm

Đăng nhập tại [dashboard](http://localhost:3080) bằng tài khoản được cấp. Chọn ESP32 trên thanh đầu trang để xem dữ liệu và thao tác với đúng thiết bị. Nếu truy cập bằng điện thoại, dùng địa chỉ LAN của máy chạy Docker. [Hướng dẫn triển khai](DEPLOYMENT.md#truy-cập-bằng-điện-thoại)

## Giám sát và điều khiển

- **Tổng quan** (`/dashboard`) hiển thị thông số môi trường, trạng thái relay, kết nối và cảnh báo gần đây.
- **Giám sát cảm biến** (`/monitoring`) hiển thị tình trạng cảm biến DHT22, HC-SR04, sóng Wi-Fi và các mẫu mới nhất.
- **Điều khiển thiết bị** (`/control`) cho phép chuyển AUTO/MANUAL, điều khiển từng relay và gửi lệnh dừng. Xem kết quả xử lý theo `requestId` ở **Nhật ký điều khiển** (`/history`). Trạng thái `SENT` cho biết backend đã gửi lệnh và đang chờ ESP32 phản hồi.

## Tưới vườn rau hai luống

1. Mở **Quản lý tưới tiêu** (`/irrigation`). Luống A là **Xà lách**, luống B là **Cải xanh**. Mỗi luống hiển thị độ ẩm đất, hai ngưỡng tưới và trạng thái van. Bể nước và bơm dùng chung nằm ở khu vực trung tâm trên màn hình rộng.
2. Ở **AUTO**, ESP32 xử lý tưới theo ngưỡng. Khi chỉ có van mở, giao diện hiển thị **Van mở, bơm dừng**. Khi bơm cũng đang chạy theo telemetry, luống tương ứng hiển thị **Đang tưới**.
3. Để tưới tay, tài khoản `ADMIN` hoặc `OPERATOR` chọn **Chuyển sang MANUAL** và đợi trạng thái cập nhật. Sau đó chọn **Tưới luống A**, **Tưới luống B** hoặc **Tưới cả hai luống**. Dùng **Dừng tưới ngay** khi cần dừng.
4. Nếu nút tưới bị khóa, xem lý do ngay trên trang. Các nguyên nhân gồm mất telemetry mới, đang ở AUTO, lỗi cảm biến nước, khóa cạn nước hoặc chạm giới hạn bơm 60 giây.

### Đọc nhật ký phiên tưới

**Nhật ký phiên tưới** ở cuối trang có bộ lọc 1, 6 hoặc 24 giờ và hiển thị tối đa 50 phiên gần nhất.

- Mỗi luống có một dòng riêng. Khi tưới cả hai, nhật ký có thể hiển thị hai dòng cùng thời điểm.
- **Ghi nhận từ** là thời điểm backend nhận mẫu đầu tiên quan sát thấy bơm chạy và van luống mở. **Ghi nhận dừng** là thời điểm mẫu sau cho thấy luống đã ngừng tưới.
- Khi mẫu dừng kèm cờ bảo vệ, nhật ký có thể ghi **Dừng do mực nước thấp**, **Dừng do lỗi cảm biến nước** hoặc **Dừng do quá 60 giây**.
- Nếu kết nối hoặc chuỗi mẫu bị gián đoạn giữa phiên, nhật ký giữ thời điểm mẫu tưới cuối và hiển thị **Chưa xác nhận kết thúc**.

Nhật ký đọc lại telemetry của thiết bị đã lưu trong MySQL. Trang **Nhật ký điều khiển** lưu riêng lệnh RPC và phản hồi. [Đặc tả API](API_SPECIFICATION.md#nhật-ký-phiên-tưới)

## Các trang còn lại

| Trang | Dùng để |
| --- | --- |
| **Điều khiển tự động** (`/automation`) | Xem và gửi các cặp ngưỡng hysteresis xuống ESP32 |
| **Phân tích dữ liệu** (`/analytics`) | Chọn khoảng thời gian, xem biểu đồ, Min/TB/Max và xuất CSV |
| **Cảnh báo** (`/alarms`) | Lọc và xác nhận đã đọc cảnh báo. Việc reset cảnh báo phần cứng dùng lệnh riêng ở trang điều khiển |
| **Quản lý thiết bị** (`/devices`) | Xem trạng thái, thông tin MQTT và sự kiện kết nối của ESP32 |
| **Quản lý nông trại** (`/farms`) | Xem các nông trại được cấp quyền và quản trị bằng tài khoản `ADMIN` |
| **Quản lý người dùng** (`/users`) | `ADMIN` quản lý tài khoản, vai trò, nông trại được gán và audit log |
| **Cài đặt** (`/settings`) | Kiểm tra hạ tầng, đổi mật khẩu và chọn giao diện sáng/tối |
