# Tài liệu Smart Farm IoT · Lab 3.1

Tài liệu phục vụ bài lab **Vườn rau hai luống**. Xem [README dự án](../README.md) để nắm phạm vi và khởi chạy nhanh.

## Chạy và sử dụng

| Tài liệu | Dùng khi |
| --- | --- |
| [Triển khai Docker Compose](DEPLOYMENT.md) | Cấu hình môi trường, khởi động dịch vụ, kết nối điện thoại cùng mạng LAN hoặc xử lý lỗi |
| [Chạy ESP32 trên Wokwi](../firmware/README.md) | Nạp sketch, kiểm tra thư viện, namespace, thiết bị và Serial Monitor |
| [Hướng dẫn sử dụng dashboard](USER_GUIDE.md) | Giám sát cảm biến, điều khiển các luống và đọc nhật ký tưới |

## Thiết kế hệ thống

| Tài liệu | Nội dung |
| --- | --- |
| [Kiến trúc](ARCHITECTURE.md) | Sơ đồ thành phần, triển khai, telemetry, RPC, xác thực và cách dựng nhật ký tưới |
| [Thiết kế nhúng](HARDWARE_DESIGN.md) | Vòng lặp ESP32, hysteresis, bơm, van và vận hành ngoại tuyến |
| [Sơ đồ chân GPIO](GPIO_MAPPING.md) | Danh sách linh kiện và chân nối trên mạch Wokwi |
| [Giao thức MQTT](MQTT_PROTOCOL.md) | Topic, trạng thái thiết bị, cấu trúc payload và vòng đời RPC |
| [REST API và WebSocket](API_SPECIFICATION.md) | Endpoint, xác thực, hợp đồng nhật ký phiên tưới và kênh STOMP |
| [Cơ sở dữ liệu](DATABASE_DESIGN.md) | ERD, bảng MySQL, chỉ mục và nguồn dữ liệu của nhật ký |
| [Bảo mật](SECURITY.md) | Xác thực, phân quyền theo nông trại và giới hạn của broker công cộng |

## Kiểm thử

Chạy backend bằng Java 21 và Maven. Chạy frontend bằng Node.js 22 và npm, cùng dòng phiên bản với CI.

```powershell
Push-Location backend
mvn test -B
Pop-Location

Push-Location frontend
npm ci
npm run lint
npm test
npm run build
Pop-Location
```

- [Kế hoạch kiểm thử](TEST_PLAN.md) liệt kê các ca tự động, tích hợp và thủ công.
- [Báo cáo kiểm thử](TEST_REPORT.md) ghi kết quả đã quan sát, kèm các ca chưa chạy.
- [Báo cáo MQTT](MQTT_TEST_REPORT.md) ghi kết quả của lần kiểm thử giao thức trước đó qua HiveMQ với trình mô phỏng client ESP32.

## Demo và bảo vệ

1. [Kịch bản demo khoảng 8 phút](DEMO_SCRIPT.md) bao quát theo dõi môi trường, tưới theo luống, cạn nước và điều khiển từ điện thoại.
2. [Báo cáo tổng kết](FINAL_REPORT.md) trình bày yêu cầu, thiết kế, kết quả và giới hạn.
3. [Câu hỏi bảo vệ](DEFENSE_QA.md) tổng hợp các chủ đề phần cứng, firmware, giao thức, backend và giao diện.
4. [Kế hoạch dự án](PROJECT_PLAN.md) lưu bối cảnh chuyển đổi kiến trúc và các mốc ban đầu.
