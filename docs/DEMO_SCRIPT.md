# Kịch bản demo Lab 3.1 · Vườn rau hai luống

## Chuẩn bị

1. Chạy hệ thống theo [hướng dẫn triển khai](DEPLOYMENT.md). Kiểm tra ba dịch vụ bằng `docker compose ps` và mở [trang trạng thái](http://localhost:3080/api/v1/health/system) để kiểm tra backend, MySQL và MQTT.
2. Chạy [firmware trong Wokwi](../firmware/README.md). Mở Serial Monitor và dashboard, đăng nhập bằng `ADMIN` hoặc `OPERATOR`, chọn `esp32-farm-01`.
3. Mở dashboard trên điện thoại cùng Wi-Fi và chuẩn bị hai tab trên máy tính cho Wokwi và trang tưới. Xem [cách cấu hình LAN](DEPLOYMENT.md#truy-cập-bằng-điện-thoại).

## Trình tự khoảng 8 phút

| Bước | Thao tác | Kết quả cần quan sát |
| --- | --- | --- |
| **1. Giám sát môi trường** | Thay đổi nhiệt độ DHT22 hoặc một cảm biến khác trên Wokwi. | Dashboard và trang giám sát nhận giá trị mới qua WebSocket. |
| **2. Tưới AUTO luống A** | Để bể trên ngưỡng phục hồi. Giữ luống B đủ ẩm, đặt luống A thấp hơn ngưỡng bật đang hiển thị. | Van A mở trước bơm theo độ trễ 500 ms. Sau khi ESP32 gửi mẫu có cả bơm và van A đang bật, luống A hiển thị **Đang tưới**. Nhật ký ghi một phiên AUTO. |
| **3. Khóa cạn nước** | Trong lúc tưới, tăng khoảng cách HC-SR04 lên 90 cm để mực nước quy đổi còn 10%. | ESP32 dừng bơm, LCD/Buzzer và dashboard báo bảo vệ. Nhật ký ghi **Dừng do mực nước thấp** khi backend nhận mẫu dừng kèm cờ khóa nước. |
| **4. Điều khiển từ điện thoại** | Phục hồi nước trên 20%, chuyển MANUAL và tưới luống B. Gửi lệnh dừng, rồi bật hoặc tắt quạt từ trang điều khiển trên điện thoại. | Wokwi đổi relay tương ứng. Nhật ký tưới ghi phiên MANUAL của luống B. Nhật ký điều khiển ghi kết quả RPC từ ESP32. |
| **5. Thử gián đoạn telemetry** | Đưa hệ thống về AUTO và bắt đầu một phiên. Sau khi thấy phiên đang chạy, dừng riêng backend bằng `docker compose stop smartfarm-backend`. Quan sát LCD/relay trong Wokwi rồi khởi động lại bằng `docker compose up -d smartfarm-backend`. | ESP32 tiếp tục xử lý cục bộ. Nếu khoảng trống telemetry vượt 10 giây, phần nhật ký trước khoảng trống hiển thị **Chưa xác nhận kết thúc** sau khi backend hoạt động lại. |

Nhật ký tự làm mới sau khoảng 10 giây. Để kết thúc phần trình bày, mở [sơ đồ kiến trúc](ARCHITECTURE.md) và giải thích vai trò của ESP32, HiveMQ, Spring Boot, MySQL và dashboard trong hai luồng telemetry và RPC.
