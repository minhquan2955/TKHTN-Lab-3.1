#ifndef SMARTFARM_MQTT_CONFIG_H
#define SMARTFARM_MQTT_CONFIG_H

// ============================================================================
// CẤU HÌNH MẠNG WI-FI & HIVEMQ MQTT BROKER - SMART FARM LAB 3.1
// Lưu ý bảo mật:
// - Không ghi thông tin xác thực (nếu dùng HiveMQ Cloud) ra Serial Monitor.
// - HiveMQ Public Broker chỉ dùng cho môi trường mô phỏng Wokwi / Lab học tập,
//   KHÔNG dùng cho phần cứng thực tế hay dữ liệu nhạy cảm.
// ============================================================================

#define FIRMWARE_VERSION "2.0.0-hivemq"

// Cấu hình Wi-Fi mô phỏng Wokwi
static const char* WIFI_SSID = "Wokwi-GUEST";
static const char* WIFI_PASSWORD = "";

// Cấu hình HiveMQ Public Broker (TCP 1883 - MQTT 3.1.1)
static const char* MQTT_HOST = "broker.hivemq.com";
static const int MQTT_PORT = 1883;

// Namespace ngẫu nhiên đồng bộ với Backend (.env -> MQTT_NAMESPACE)
static const char* MQTT_NAMESPACE = "sf-lab31-9f4k2m";
static const char* DEVICE_ID = "esp32-farm-01";

// Tùy chọn chuyển sang HiveMQ Cloud (TLS 8883 + Username/Password) khi cần
#define MQTT_USE_AUTH 0
static const char* MQTT_USERNAME = "";
static const char* MQTT_PASSWORD = "";

// Giới hạn bộ nhớ & bảo vệ bản tin MQTT
static const size_t SMARTFARM_MQTT_BUFFER_SIZE = 1536;
static const size_t RPC_MAX_PAYLOAD_LEN = 1024;
static const uint8_t RPC_DEDUP_CACHE_SIZE = 16;

#endif // SMARTFARM_MQTT_CONFIG_H
