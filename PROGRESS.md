# PROGRESS.md — Nhật ký Tiến độ Triển khai Smart Farm IoT

| Giai đoạn | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| Giai đoạn 0 | Khởi tạo Workspace, Git, `.env`, `AGENTS.md`, `PROJECT_PLAN.md` | DONE | Trích xuất nguyên bản Wokwi `482657005563505665` |
| Giai đoạn 1 | Phân tích hệ thống Wokwi hiện tại & kiểm kê GPIO | DONE | Đã lập `GPIO_MAPPING.md` & `HARDWARE_DESIGN.md` |
| Giai đoạn 2 | Chuyển đổi Firmware ESP32 sang HiveMQ | DONE | `firmware/sketch.ino`, `mqtt_config.h`, `diagram.json`, `libraries.txt`, `README.md` |
| Giai đoạn 3 | Chuẩn hóa MQTT Protocol | DONE | 5 nhóm topic, 26 trường telemetry, 20 RPC methods (`MQTT_PROTOCOL.md`) |
| Giai đoạn 4-9, 11 | Xây dựng Backend Java 21 Spring Boot + MySQL + MQTT + WS + Security | DONE | Build sạch, 5/5 test Maven PASS |
| Giai đoạn 10 | Xây dựng React + TypeScript Frontend (13 trang) | DONE | `tsc`, `eslint` (0 errors), `vitest` (2/2), `vite build` PASS |
| Giai đoạn 12 | Edge Computing & Offline Control | DONE | Duy trì toàn bộ vòng lặp cục bộ, Hysteresis, Interlock & Pump protection trên ESP32 |
| Giai đoạn 13 | Docker Compose & Deployment | DONE | 3 container `smartfarm-mysql`, `smartfarm-backend`, `smartfarm-frontend` đều `Up (healthy)` |
| Giai đoạn 14 | Kiểm thử tự động (Unit, Integration, E2E qua HiveMQ thật) | DONE | Backend 5/5 PASS, Frontend 2/2 PASS, Live E2E HiveMQ 15/15 PASS; Wokwi Browser `NOT RUN` |
| Giai đoạn 15 | Tài liệu tiếng Việt & Hồ sơ bảo vệ Lab (55 Q&A) | DONE | Đầy đủ 16 tài liệu trong `docs/` + 13+ sơ đồ Mermaid |
