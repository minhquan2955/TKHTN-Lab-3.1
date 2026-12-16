// ============================================================================
// LAB 3.1 - HỆ THỐNG QUẢN LÝ NÔNG TRẠI THÔNG MINH (SMART FARM + HIVEMQ)
// Môi trường mô phỏng: Wokwi (ESP32) | Giao thức: MQTT 3.1.1 (HiveMQ Port 1883)
// Yêu cầu thư viện: ArduinoJson phiên bản 7.x, PubSubClient, DHT, LiquidCrystal_I2C
// ============================================================================

#include <Arduino.h>
#include <Wire.h>
#include <DHT.h>
#include <LiquidCrystal_I2C.h>
#include <math.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include "mqtt_config.h"

// ============================================================================
// 1. KHAI BÁO CHÂN GPIO (LƯU Ý: CẢM BIẾN ANALOG DÙNG KÊNH ADC1 ĐỂ TRÁNH XUNG ĐỘT WIFI)
// ============================================================================

// Cảm biến nhiệt độ & độ ẩm không khí DHT22
#define DHT_PIN 15
#define DHT_TYPE DHT22

// Cảm biến tương tự (Analog - ADC1)
#define SOIL_A_PIN 34   // Cảm biến độ ẩm đất khu vực A (Biến trở 1)
#define SOIL_B_PIN 35   // Cảm biến độ ẩm đất khu vực B (Biến trở 2)
#define LIGHT_PIN 32    // Cảm biến cường độ ánh sáng quang trở (LDR)

// Cảm biến siêu âm HC-SR04 đo mức nước trong bể chứa
#define TRIG_PIN 18
#define ECHO_PIN 19

// 6 chân điều khiển module Relay (kích mức cao do dùng transistor PNP trên Wokwi)
#define PUMP_PIN 26     // Relay 1: Máy bơm nước chính
#define VALVE_A_PIN 27  // Relay 2: Van điện từ tưới khu vực A
#define VALVE_B_PIN 25  // Relay 3: Van điện từ tưới khu vực B
#define FAN_PIN 23      // Relay 4: Quạt thông gió làm mát
#define LAMP_PIN 16     // Relay 5: Đèn chiếu sáng quang hợp
#define MIST_PIN 17     // Relay 6: Hệ thống phun sương tạo ẩm

// Giao tiếp I2C cho màn hình LCD 20x4 và còi cảnh báo Buzzer
#define SDA_PIN 21
#define SCL_PIN 22
#define BUZZER_PIN 33

#define RELAY_ON HIGH
#define RELAY_OFF LOW

// ============================================================================
// 2. KHỞI TẠO ĐỐI TƯỢNG PHẦN CỨNG
// ============================================================================

DHT dht(DHT_PIN, DHT_TYPE);
LiquidCrystal_I2C lcd(0x27, 20, 4); // Địa chỉ I2C mặc định 0x27, màn hình 20 cột x 4 dòng

// ============================================================================
// 3. CẤU HÌNH NGƯỠNG ĐIỀU KHIỂN TỰ ĐỘNG (CÓ VÙNG TRỄ HYSTERESIS CHỐNG ĐÓNG/NGẮT LIÊN TỤC)
// ============================================================================

// Ngưỡng độ ẩm đất (%): dưới 30% thì bật tưới, đạt 60% thì tắt
int soilOn = 30;
int soilOff = 60;

// Ngưỡng nhiệt độ (°C): trên 35°C bật quạt, giảm xuống <= 32°C tắt quạt
float tempOn = 35.0;
float tempOff = 32.0;

// Ngưỡng ánh sáng (%): dưới 30% bật đèn, đạt >= 40% tắt đèn
int lightOn = 30;
int lightOff = 40;

// Ngưỡng độ ẩm không khí (%): dưới 40% bật phun sương, đạt >= 60% tắt
float humidityOn = 40.0;
float humidityOff = 60.0;

// Ngưỡng bảo vệ mực nước bể chứa (%): dưới 15% khóa bơm, phục hồi >= 20% mở khóa
const int WATER_MIN = 15;
const int WATER_RECOVER = 20;

// Chu kỳ thực thi các tác vụ (đơn vị: mili-giây)
const unsigned long SENSOR_INTERVAL = 2500; // Đọc DHT22, độ ẩm đất, ánh sáng mỗi 2.5s
const unsigned long WATER_INTERVAL = 500;   // Kiểm tra mực nước nhanh mỗi 0.5s
const unsigned long LCD_INTERVAL = 1000;    // Cập nhật màn hình LCD mỗi 1s
const unsigned long SERIAL_INTERVAL = 5000; // In log trạng thái ra Serial mỗi 5s

// Giới hạn thời gian chạy bơm liên tục tối đa 60s để tránh cháy bơm / tràn nước
const unsigned long MAX_PUMP_RUNTIME = 60000;

// Độ trễ 500ms chờ van điện từ mở hoàn toàn trước khi kích máy bơm (tránh tăng áp ống)
const unsigned long VALVE_OPEN_DELAY = 500;

// ============================================================================
// 4. BIẾN LƯU TRỮ DỮ LIỆU CẢM BIẾN
// ============================================================================

float temperature = NAN;
float humidity = NAN;

int soilA = 0;
int soilB = 0;
int lightLevel = 0;

float waterDistance = -1; // Khoảng cách từ cảm biến siêu âm đến mặt nước (cm)
int waterLevel = -1;      // Mức nước quy đổi ra phần trăm (0 - 100%)

bool sensorsReady = false;
bool dhtValid = false;
bool waterValid = false;

// ============================================================================
// 5. CHẾ ĐỘ HOẠT ĐỘNG VÀ TRẠNG THÁI THIẾT BỊ
// ============================================================================

bool autoMode = true; // Mặc định khởi động ở chế độ Tự động (AUTO)

// Biến lưu "yêu cầu" điều khiển (từ logic Auto, Serial hoặc RPC qua HiveMQ)
bool requestPump = false;
bool requestValveA = false;
bool requestValveB = false;
bool requestFan = false;
bool requestLamp = false;
bool requestMist = false;

// Biến lưu trạng thái đóng/ngắt thực tế của 6 Relay sau khi đã qua lớp kiểm tra an toàn
bool pumpState = false;
bool valveAState = false;
bool valveBState = false;
bool fanState = false;
bool lampState = false;
bool mistState = false;

// ============================================================================
// 6. BIẾN TRẠNG THÁI BẢO VỆ VÀ CẢNH BÁO
// ============================================================================

bool waterLocked = true;   // Khóa an toàn khi bể cạn nước
bool pumpTimeout = false;  // Cờ báo lỗi bơm chạy quá thời gian MAX_PUMP_RUNTIME
bool alarmActive = false;  // Cờ báo hệ thống đang có cảnh báo
bool buzzerMuted = false;  // Cờ tắt tiếng còi tạm thời

unsigned long pumpStartTime = 0;  // Thời điểm bơm bắt đầu chạy
unsigned long valveReadyTime = 0; // Thời điểm van thay đổi trạng thái xong

// Theo dõi chuyển đổi trạng thái cảnh báo để publish sự kiện lên topic alarm
bool prevWaterLocked = false;
bool prevPumpTimeout = false;
bool prevWaterInvalid = false;
bool prevDhtInvalid = false;
bool alarmBaselineInit = false;

// ============================================================================
// 7. BIẾN ĐỊNH THỜI KHÔNG CHẶN (NON-BLOCKING TIMERS)
// ============================================================================

unsigned long lastSensorRead = 0;
unsigned long lastWaterRead = 0;
unsigned long lastLCDUpdate = 0;
unsigned long lastSerialUpdate = 0;

unsigned long lastBuzzerTime = 0;
bool buzzerBeeping = false;
bool showStatusPage = false; // Luân phiên giữa trang 1 (Cảm biến) và trang 2 (Thiết bị) trên LCD

String serialBuffer = "";
bool serialOverflow = false;

// ============================================================================
// 8. CẤU HÌNH MẠNG WI-FI VÀ HIVEMQ MQTT BROKER
// ============================================================================

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

String mqttClientId;
String telemetryTopic;
String rpcRequestTopicFilter;
String rpcRequestPrefix;
String rpcResponsePrefix;
String statusTopic;
String alarmTopic;

const unsigned long MQTT_INTERVAL = 3000;      // Gửi telemetry định kỳ mỗi 3 giây
const unsigned long RECONNECT_INTERVAL = 5000; // Thử kết nối lại Wi-Fi/MQTT sau mỗi 5 giây

unsigned long lastMQTTSend = 0;
unsigned long lastWiFiAttempt = 0;
unsigned long lastMQTTAttempt = 0;

bool telemetryPending = true; // Cờ yêu cầu gửi telemetry ngay lập tức khi thiết bị đổi trạng thái
bool ntpStarted = false;

// Bộ nhớ vòng chống thực thi trùng lặp requestId RPC
String processedRequestIds[RPC_DEDUP_CACHE_SIZE];
uint8_t processedRequestHead = 0;

// ============================================================================
// 9. CÁC HÀM HỖ TRỢ CƠ BẢN & BẢO MẬT RPC
// ============================================================================

const char* onOff(bool state) {
  return state ? "ON" : "OFF";
}

void writeRelay(int pin, bool state) {
  digitalWrite(pin, state ? RELAY_ON : RELAY_OFF);
}

// Xóa toàn bộ yêu cầu bật thiết bị
void clearRequests() {
  requestPump = false;
  requestValveA = false;
  requestValveB = false;
  requestFan = false;
  requestLamp = false;
  requestMist = false;
}

void initMqttTopicsAndClientId() {
  String base = String("smartfarm/") + MQTT_NAMESPACE + "/" + DEVICE_ID;
  telemetryTopic = base + "/telemetry";
  rpcRequestPrefix = base + "/rpc/request/";
  rpcRequestTopicFilter = rpcRequestPrefix + "+";
  rpcResponsePrefix = base + "/rpc/response/";
  statusTopic = base + "/status";
  alarmTopic = base + "/alarm";

  uint64_t chipMac = ESP.getEfuseMac();
  char macSuffix[13];
  snprintf(macSuffix, sizeof(macSuffix), "%04X%08X",
           (uint16_t)(chipMac >> 32), (uint32_t)chipMac);
  mqttClientId = String("smartfarm-") + DEVICE_ID + "-" + String(macSuffix).substring(6);
}

bool isValidRequestId(const String& reqId) {
  if (reqId.length() == 0 || reqId.length() > 64) {
    return false;
  }
  for (unsigned int i = 0; i < reqId.length(); i++) {
    char c = reqId[i];
    bool ok = (c >= 'a' && c <= 'z') ||
              (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') ||
              c == '-' || c == '_';
    if (!ok) return false;
  }
  return true;
}

bool isDuplicateRequestId(const String& reqId) {
  for (uint8_t i = 0; i < RPC_DEDUP_CACHE_SIZE; i++) {
    if (processedRequestIds[i].length() > 0 && processedRequestIds[i] == reqId) {
      return true;
    }
  }
  return false;
}

void rememberRequestId(const String& reqId) {
  processedRequestIds[processedRequestHead] = reqId;
  processedRequestHead = (processedRequestHead + 1) % RPC_DEDUP_CACHE_SIZE;
}

bool isNtpSynced() {
  time_t nowSec = time(nullptr);
  return nowSec > 1700000000L; // Sau năm 2023 -> đồng hồ NTP đã đồng bộ
}

// ============================================================================
// 10. KHỞI TẠO CHÂN VÀO/RA (GPIO)
// ============================================================================

void setupPins() {
  const int relayPins[] = {
    PUMP_PIN, VALVE_A_PIN, VALVE_B_PIN, FAN_PIN, LAMP_PIN, MIST_PIN
  };

  // Đảm bảo tất cả relay đều tắt ngay lúc khởi động
  for (int i = 0; i < 6; i++) {
    digitalWrite(relayPins[i], RELAY_OFF);
    pinMode(relayPins[i], OUTPUT);
  }

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(TRIG_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  analogReadResolution(12); // Độ phân giải ADC 12-bit (giá trị từ 0 đến 4095)
}

// ============================================================================
// 11. ĐỌC VÀ LỌC NHIỄU CẢM BIẾN ANALOG
// ============================================================================

int readPercent(int pin, bool reverse) {
  long total = 0;

  // Lấy trung bình cộng 8 mẫu liên tiếp để giảm nhiễu ADC
  for (int i = 0; i < 8; i++) {
    total += analogRead(pin);
  }

  float average = total / 8.0;
  int percent = round(average * 100.0 / 4095.0);
  percent = constrain(percent, 0, 100);

  // Đảo thang đo nếu cần (ví dụ LDR: điện áp giảm khi trời sáng -> đảo để % cao = sáng mạnh)
  if (reverse) {
    percent = 100 - percent;
  }

  return percent;
}

// ============================================================================
// 12. ĐO KHOẢNG CÁCH BẰNG CẢM BIẾN SIÊU ÂM HC-SR04
// ============================================================================

float readDistance() {
  // Phát xung kích 10 micro-giây tại chân TRIG
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  // Đo độ rộng xung phản hồi tại chân ECHO (timeout 30ms ~ khoảng cách tối đa 5m)
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);

  if (duration == 0) {
    return -1; // Lỗi không nhận được xung phản hồi
  }

  // Công thức tính khoảng cách: quãng đường = (thời gian * vận tốc âm thanh 0.0343 cm/us) / 2
  float distance = duration * 0.0343 / 2.0;

  if (distance < 2 || distance > 400) {
    return -1; // Ngoài dải đo hợp lệ của HC-SR04
  }

  return distance;
}

// ============================================================================
// 13. TÍNH MỨC NƯỚC BỂ CHỨA VÀ KIỂM TRA KHÓA BẢO VỆ CẠN NƯỚC
// ============================================================================

void readWaterSensor() {
  waterDistance = readDistance();
  waterValid = waterDistance >= 0;

  if (!waterValid) {
    waterLevel = -1;
    waterLocked = true; // Khóa bơm ngay nếu cảm biến mực nước bị lỗi
    return;
  }

  // Giả lập chiều cao bể nước là 100 cm -> Mức nước = 100 - khoảng cách từ đỉnh bể tới mặt nước
  waterLevel = constrain((int)round(100.0 - waterDistance), 0, 100);

  // Khóa hệ thống tưới khi mực nước tụt xuống dưới 15%
  if (waterLevel < WATER_MIN) {
    waterLocked = true;
  }
  // Chỉ mở khóa lại khi mực nước được cấp đạt từ 20% trở lên (tránh đóng/ngắt liên tục)
  else if (waterLevel >= WATER_RECOVER) {
    waterLocked = false;
  }
}

// ============================================================================
// 14. ĐỌC TẤT CẢ CẢM BIẾN MÔI TRƯỜNG
// ============================================================================

void readSensors() {
  temperature = dht.readTemperature();
  humidity = dht.readHumidity();

  dhtValid = !isnan(temperature) && !isnan(humidity);

  soilA = readPercent(SOIL_A_PIN, false);
  soilB = readPercent(SOIL_B_PIN, false);
  lightLevel = readPercent(LIGHT_PIN, true); // Đảo giá trị để ánh sáng mạnh -> % cao

  sensorsReady = true;
}

// ============================================================================
// 15. LOGIC ĐIỀU KHIỂN TỰ ĐỘNG (AUTO MODE)
// ============================================================================

void processAutoMode() {
  if (!autoMode || !sensorsReady) {
    return;
  }

  // Điều khiển tưới tự động khu vực A theo ngưỡng trễ [soilOn, soilOff]
  if (soilA < soilOn) {
    requestValveA = true;
  } else if (soilA >= soilOff) {
    requestValveA = false;
  }

  // Điều khiển tưới tự động khu vực B theo ngưỡng trễ [soilOn, soilOff]
  if (soilB < soilOn) {
    requestValveB = true;
  } else if (soilB >= soilOff) {
    requestValveB = false;
  }

  // Máy bơm chỉ được yêu cầu chạy khi có ít nhất 1 van khu vực đang mở
  requestPump = requestValveA || requestValveB;

  // Điều khiển Quạt và Phun sương dựa trên dữ liệu DHT22
  if (dhtValid) {
    if (temperature > tempOn) {
      requestFan = true;
    } else if (temperature <= tempOff) {
      requestFan = false;
    }

    if (humidity < humidityOn) {
      requestMist = true;
    } else if (humidity >= humidityOff) {
      requestMist = false;
    }
  } else {
    // Tắt quạt và phun sương nếu cảm biến DHT22 bị lỗi
    requestFan = false;
    requestMist = false;
  }

  // Điều khiển Đèn chiếu sáng theo cường độ ánh sáng
  if (lightLevel < lightOn) {
    requestLamp = true;
  } else if (lightLevel >= lightOff) {
    requestLamp = false;
  }
}

// ============================================================================
// 16. ĐÓNG/NGẮT RELAY BƠM VÀ GHI NHẬN THỜI ĐIỂM BẮT ĐẦU CHẠY
// ============================================================================

void setPumpOutput(bool state) {
  if (state == pumpState) {
    return;
  }

  pumpState = state;
  telemetryPending = true;
  writeRelay(PUMP_PIN, pumpState);

  if (pumpState) {
    pumpStartTime = millis();
    Serial.println("[PUMP] Started");
  } else {
    Serial.println("[PUMP] Stopped");
  }
}

// ============================================================================
// 17. LỚP KIỂM TRA AN TOÀN (INTERLOCK) VÀ XUẤT TÍN HIỆU RA 6 RELAY
// ============================================================================

void applyOutputs() {
  unsigned long now = millis();

  // Bảo vệ quá thời gian chạy bơm liên tục (60 giây)
  if (pumpState && now - pumpStartTime >= MAX_PUMP_RUNTIME) {
    pumpTimeout = true;
    Serial.println("[ALARM] Pump timeout!");
  }

  // Điều kiện an toàn bắt buộc để hệ thống tưới được phép hoạt động
  bool irrigationSafe = sensorsReady && waterValid && !waterLocked && !pumpTimeout;

  // Ở chế độ Manual, nếu gặp sự cố an toàn thì hủy lệnh tưới (không tự chạy lại khi hết lỗi)
  if (!irrigationSafe && !autoMode) {
    requestPump = false;
    requestValveA = false;
    requestValveB = false;
  }

  bool desiredValveA = irrigationSafe && requestValveA;
  bool desiredValveB = irrigationSafe && requestValveB;
  bool hasOpenValve = desiredValveA || desiredValveB;
  bool desiredPump = irrigationSafe && requestPump && hasOpenValve;

  bool valvesChanged = (desiredValveA != valveAState) || (desiredValveB != valveBState);

  // Nguyên tắc thủy lực: Tắt bơm trước khi đóng/mở van
  if (!desiredPump || valvesChanged) {
    setPumpOutput(false);
  }

  // Cập nhật trạng thái van A và van B
  if (valvesChanged) {
    telemetryPending = true;
    valveAState = desiredValveA;
    valveBState = desiredValveB;

    writeRelay(VALVE_A_PIN, valveAState);
    writeRelay(VALVE_B_PIN, valveBState);

    valveReadyTime = millis(); // Bắt đầu đếm trễ 500ms chờ van mở hẳn
  }

  // Chỉ bật bơm sau khi van đã mở ổn định đủ VALVE_OPEN_DELAY (500ms)
  if (desiredPump && millis() - valveReadyTime >= VALVE_OPEN_DELAY) {
    setPumpOutput(true);
  }

  // Cập nhật các thiết bị điện môi trường (Quạt, Đèn, Phun sương)
  if (fanState != requestFan || lampState != requestLamp || mistState != requestMist) {
    telemetryPending = true;
  }
  fanState = requestFan;
  lampState = requestLamp;
  mistState = requestMist;

  writeRelay(FAN_PIN, fanState);
  writeRelay(LAMP_PIN, lampState);
  writeRelay(MIST_PIN, mistState);

  // Kích hoạt trạng thái cảnh báo tổng nếu có bất kỳ lỗi cảm biến/mức nước/quá giờ bơm nào
  bool newAlarm = !waterValid || waterLocked || pumpTimeout || (sensorsReady && !dhtValid);

  if (newAlarm && !alarmActive) {
    buzzerMuted = false; // Tự động bật lại tiếng còi khi xuất hiện lỗi mới
    Serial.println("[ALARM] Warning activated");
  }

  alarmActive = newAlarm;
  if (!alarmActive) {
    buzzerMuted = false;
  }
}

// ============================================================================
// 18. ĐIỀU KHIỂN CÒI BÁO ĐỘNG (BUZZER) KIỂU KHÔNG CHẶN (NON-BLOCKING)
// ============================================================================

void updateBuzzer() {
  unsigned long now = millis();

  if (!alarmActive || buzzerMuted) {
    if (buzzerBeeping) {
      noTone(BUZZER_PIN);
      buzzerBeeping = false;
    }
    return;
  }

  // Kêu bíp 200ms, ngắt nghỉ 800ms ở tần số 1500Hz
  unsigned long interval = buzzerBeeping ? 200 : 800;

  if (now - lastBuzzerTime >= interval) {
    lastBuzzerTime = now;
    buzzerBeeping = !buzzerBeeping;

    if (buzzerBeeping) {
      tone(BUZZER_PIN, 1500);
    } else {
      noTone(BUZZER_PIN);
    }
  }
}

// ============================================================================
// 19. HIỂN THỊ MÀN HÌNH LCD 20x4 (CHỐNG NHẤP NHÁY BẰNG CÁCH GHI ĐÈ ĐỦ 20 KÝ TỰ)
// ============================================================================

void lcdLine(int row, String text) {
  if (text.length() > 20) {
    text = text.substring(0, 20);
  }
  while (text.length() < 20) {
    text += " ";
  }
  lcd.setCursor(0, row);
  lcd.print(text);
}

void updateLCD() {
  // Tự động luân phiên hiển thị 2 trang thông tin mỗi 4 giây
  showStatusPage = (millis() / 4000) % 2;
  String modeText = autoMode ? "AUTO" : "MANUAL";

  if (alarmActive) {
    lcdLine(0, "SMART FARM !ALARM");
  } else {
    lcdLine(0, "SMART FARM " + modeText);
  }

  if (!showStatusPage) {
    // TRANG 1: Hiển thị toàn bộ thông số cảm biến môi trường
    if (dhtValid) {
      lcdLine(1, "T:" + String(temperature, 1) + "C H:" + String(humidity, 0) + "%");
    } else {
      lcdLine(1, "DHT22 ERROR");
    }

    lcdLine(2, "SOIL A:" + String(soilA) + "% B:" + String(soilB) + "%");

    String waterText = waterValid ? String(waterLevel) + "%" : "ERR";
    lcdLine(3, "L:" + String(lightLevel) + "% W:" + waterText);
  } else {
    // TRANG 2: Hiển thị trạng thái 6 thiết bị chấp hành và kết nối HiveMQ
    lcdLine(1, String("P:") + onOff(pumpState) + " A:" + onOff(valveAState) + " B:" + onOff(valveBState));
    lcdLine(2, String("F:") + onOff(fanState) + " L:" + onOff(lampState) + " M:" + onOff(mistState));

    if (pumpTimeout) {
      lcdLine(3, "PUMP TIMEOUT!");
    } else if (!waterValid) {
      lcdLine(3, "WATER SENSOR ERROR");
    } else if (waterLocked) {
      lcdLine(3, "LOW WATER - LOCKED");
    } else if (!dhtValid) {
      lcdLine(3, "DHT22 ERROR");
    } else {
      lcdLine(3, WiFi.status() != WL_CONNECTED ? "WIFI OFFLINE" :
                 mqtt.connected() ? "HIVEMQ ONLINE" : "MQTT OFFLINE");
    }
  }
}

// ============================================================================
// 20. IN BÁO CÁO TRẠNG THÁI RA SERIAL MONITOR
// ============================================================================

void printStatus() {
  Serial.println();
  Serial.println("==========================");
  Serial.println("SMART FARM - LAB 3.1");
  Serial.println("==========================");

  Serial.print("Mode: ");
  Serial.println(autoMode ? "AUTO" : "MANUAL");
  Serial.printf("Temperature: %.1f C\n", temperature);
  Serial.printf("Humidity: %.1f %%\n", humidity);
  Serial.printf("Soil A: %d %%\n", soilA);
  Serial.printf("Soil B: %d %%\n", soilB);
  Serial.printf("Light: %d %%\n", lightLevel);
  Serial.printf("Water distance: %.1f cm\n", waterDistance);
  Serial.printf("Water level: %d %%\n", waterLevel);

  Serial.println("--------------------------");
  Serial.printf("Pump    : %s\n", onOff(pumpState));
  Serial.printf("Valve A : %s\n", onOff(valveAState));
  Serial.printf("Valve B : %s\n", onOff(valveBState));
  Serial.printf("Fan     : %s\n", onOff(fanState));
  Serial.printf("Lamp    : %s\n", onOff(lampState));
  Serial.printf("Mist    : %s\n", onOff(mistState));

  Serial.println("--------------------------");
  Serial.printf("Water lock: %s\n", waterLocked ? "YES" : "NO");
  Serial.printf("Pump timeout: %s\n", pumpTimeout ? "YES" : "NO");
  Serial.printf("Alarm: %s\n", alarmActive ? "ACTIVE" : "NORMAL");

  if (pumpState) {
    Serial.printf("Pump runtime: %lu s\n", (millis() - pumpStartTime) / 1000);
  }
  Serial.println("==========================");
}

// ============================================================================
// 21. DANH SÁCH LỆNH ĐIỀU KHIỂN QUA SERIAL MONITOR
// ============================================================================

void printHelp() {
  Serial.println();
  Serial.println("AVAILABLE COMMANDS");
  Serial.println("--------------------------");
  Serial.println("AUTO / MANUAL");
  Serial.println("PUMP ON / PUMP OFF");
  Serial.println("VALVEA ON / VALVEA OFF");
  Serial.println("VALVEB ON / VALVEB OFF");
  Serial.println("FAN ON / FAN OFF");
  Serial.println("LAMP ON / LAMP OFF");
  Serial.println("MIST ON / MIST OFF");
  Serial.println("IRRIGATE A / IRRIGATE B / IRRIGATE BOTH");
  Serial.println("STOP WATER / ALL OFF");
  Serial.println("STATUS / MUTE / RESET ALARM");
  Serial.println("SOIL ON 30 / SOIL OFF 60");
  Serial.println("HELP");
  Serial.println("--------------------------");
}

// ============================================================================
// 22. CHUYỂN ĐỔI CHẾ ĐỘ AUTO <-> MANUAL
// ============================================================================

void setMode(bool automatic) {
  if (autoMode == automatic) {
    return;
  }

  clearRequests();
  setPumpOutput(false);
  autoMode = automatic;

  Serial.print("[MODE] ");
  Serial.println(autoMode ? "AUTO" : "MANUAL");
}

// ============================================================================
// 23. BỘ PHÂN TÍCH VÀ XỬ LÝ LỆNH TỪ SERIAL MONITOR
// ============================================================================

void handleCommand(String command) {
  command.trim();
  command.toUpperCase();

  if (command.length() == 0) return;

  Serial.println();
  Serial.println("Command: " + command);

  if (command == "HELP") { printHelp(); return; }
  if (command == "STATUS") { printStatus(); return; }
  if (command == "AUTO") { setMode(true); return; }
  if (command == "MANUAL") { setMode(false); return; }

  if (command == "MUTE") {
    buzzerMuted = true;
    Serial.println("Buzzer muted");
    return;
  }

  if (command == "RESET ALARM") {
    if (!waterValid || waterLocked) {
      Serial.println("Cannot reset: water unsafe");
      return;
    }
    pumpTimeout = false;
    buzzerMuted = false;
    Serial.println("Pump timeout cleared");
    return;
  }

  if (command == "ALL OFF") {
    autoMode = false;
    clearRequests();
    setPumpOutput(false);
    Serial.println("All devices stopped");
    return;
  }

  if (command == "STOP WATER") {
    autoMode = false;
    requestPump = false;
    requestValveA = false;
    requestValveB = false;
    setPumpOutput(false);
    Serial.println("Irrigation stopped");
    return;
  }

  // Cài đặt ngưỡng độ ẩm đất qua Serial (ví dụ: SOIL ON 35)
  if (command.startsWith("SOIL ON ") || command.startsWith("SOIL OFF ")) {
    bool settingOn = command.startsWith("SOIL ON ");
    String number = command.substring(settingOn ? 8 : 9);
    number.trim();

    bool validNumber = number.length() > 0 && number.length() <= 3;
    for (unsigned int i = 0; i < number.length(); i++) {
      if (number[i] < '0' || number[i] > '9') validNumber = false;
    }

    if (!validNumber) {
      Serial.println("Invalid number");
      return;
    }

    int value = number.toInt();
    if (settingOn && value >= 0 && value < soilOff) {
      soilOn = value;
      Serial.printf("Soil ON: %d %%\n", soilOn);
    } else if (!settingOn && value > soilOn && value <= 100) {
      soilOff = value;
      Serial.printf("Soil OFF: %d %%\n", soilOff);
    } else {
      Serial.println("Invalid threshold");
    }
    return;
  }

  // Chặn điều khiển thủ công nếu hệ thống đang ở chế độ AUTO
  if (autoMode) {
    Serial.println("Switch to MANUAL first!");
    return;
  }

  bool irrigationSafe = sensorsReady && waterValid && !waterLocked && !pumpTimeout;

  if (command == "PUMP ON") {
    if (!irrigationSafe) { Serial.println("Pump blocked: unsafe water"); return; }
    if (!requestValveA && !requestValveB) { Serial.println("Open at least one valve first"); return; }
    requestPump = true;
  } else if (command == "PUMP OFF") {
    requestPump = false;
  } else if (command == "VALVEA ON") {
    if (!irrigationSafe) { Serial.println("Irrigation locked"); return; }
    requestValveA = true;
  } else if (command == "VALVEA OFF") {
    requestValveA = false;
  } else if (command == "VALVEB ON") {
    if (!irrigationSafe) { Serial.println("Irrigation locked"); return; }
    requestValveB = true;
  } else if (command == "VALVEB OFF") {
    requestValveB = false;
  } else if (command == "IRRIGATE A" || command == "IRRIGATE B" || command == "IRRIGATE BOTH") {
    if (!irrigationSafe) { Serial.println("Irrigation locked"); return; }
    requestValveA = command != "IRRIGATE B";
    requestValveB = command != "IRRIGATE A";
    requestPump = true;
  } else if (command == "FAN ON") {
    requestFan = true;
  } else if (command == "FAN OFF") {
    requestFan = false;
  } else if (command == "LAMP ON") {
    requestLamp = true;
  } else if (command == "LAMP OFF") {
    requestLamp = false;
  } else if (command == "MIST ON") {
    requestMist = true;
  } else if (command == "MIST OFF") {
    requestMist = false;
  } else {
    Serial.println("Unknown command. Type HELP");
    return;
  }

  if (!requestValveA && !requestValveB) {
    requestPump = false;
  }
  Serial.println("Command accepted");
}

void processSerial() {
  int count = 0;
  while (Serial.available() && count < 128) {
    count++;
    char ch = Serial.read();

    if (ch == '\n' || ch == '\r') {
      if (!serialOverflow && serialBuffer.length() > 0) {
        handleCommand(serialBuffer);
      }
      serialBuffer = "";
      serialOverflow = false;
    } else if (!serialOverflow) {
      if (serialBuffer.length() < 100) {
        serialBuffer += ch;
      } else {
        serialOverflow = true;
        Serial.println("Command too long");
      }
    }
  }
}

// ============================================================================
// 24. ĐÓNG GÓI JSON VÀ GỬI DỮ LIỆU TELEMETRY / CẢNH BÁO LÊN HIVEMQ
// ============================================================================

void publishAlarmEvent(const char* type, const char* severity, const char* message, bool active) {
  if (!mqtt.connected()) {
    return;
  }

  JsonDocument doc;
  doc["deviceId"] = DEVICE_ID;
  doc["type"] = type;
  doc["severity"] = severity;
  doc["message"] = message;
  doc["active"] = active;
  doc["waterLevel"] = waterValid ? waterLevel : -1;
  doc["pumpTimeout"] = pumpTimeout;

  char buffer[384];
  if (measureJson(doc) < sizeof(buffer)) {
    serializeJson(doc, buffer, sizeof(buffer));
    mqtt.publish(alarmTopic.c_str(), buffer, false);
  }
}

void publishAlarmEvents() {
  if (!sensorsReady || !mqtt.connected()) {
    return;
  }

  bool waterInvalid = !waterValid;
  bool dhtInvalid = !dhtValid;

  if (!alarmBaselineInit) {
    alarmBaselineInit = true;
    prevWaterLocked = waterLocked;
    prevPumpTimeout = pumpTimeout;
    prevWaterInvalid = waterInvalid;
    prevDhtInvalid = dhtInvalid;

    if (waterLocked) publishAlarmEvent("LOW_WATER", "CRITICAL", "Muc nuoc be chua duoi nguong an toan (<15%)", true);
    if (pumpTimeout) publishAlarmEvent("PUMP_TIMEOUT", "CRITICAL", "May bom chay qua gioi han 60 giay", true);
    if (waterInvalid) publishAlarmEvent("WATER_SENSOR_ERROR", "HIGH", "Cam bien sieu am HC-SR04 khong phan hoi", true);
    if (dhtInvalid) publishAlarmEvent("DHT_SENSOR_ERROR", "MEDIUM", "Cam bien nhiet do/do am DHT22 loi doc du lieu", true);
    return;
  }

  if (waterLocked != prevWaterLocked) {
    prevWaterLocked = waterLocked;
    publishAlarmEvent("LOW_WATER", waterLocked ? "CRITICAL" : "INFO",
                      waterLocked ? "Muc nuoc thap (<15%), da khoa tuoi" : "Muc nuoc da phuc hoi (>=20%)",
                      waterLocked);
  }
  if (pumpTimeout != prevPumpTimeout) {
    prevPumpTimeout = pumpTimeout;
    publishAlarmEvent("PUMP_TIMEOUT", pumpTimeout ? "CRITICAL" : "INFO",
                      pumpTimeout ? "May bom chay qua 60s, da ngat bao ve" : "Da reset loi qua gio may bom",
                      pumpTimeout);
  }
  if (waterInvalid != prevWaterInvalid) {
    prevWaterInvalid = waterInvalid;
    publishAlarmEvent("WATER_SENSOR_ERROR", waterInvalid ? "HIGH" : "INFO",
                      waterInvalid ? "Mat tin hieu cam bien muc nuoc HC-SR04" : "Cam bien muc nuoc HC-SR04 da hoat dong lai",
                      waterInvalid);
  }
  if (dhtInvalid != prevDhtInvalid) {
    prevDhtInvalid = dhtInvalid;
    publishAlarmEvent("DHT_SENSOR_ERROR", dhtInvalid ? "MEDIUM" : "INFO",
                      dhtInvalid ? "Cam bien DHT22 doc gia tri NaN" : "Cam bien DHT22 da phuc hoi",
                      dhtInvalid);
  }
}

void sendTelemetry() {
  if (!mqtt.connected()) {
    return;
  }

  JsonDocument data; // Cú pháp chuẩn của ArduinoJson 7
  data["deviceId"] = DEVICE_ID;

  // 1. Thông số môi trường (chỉ gửi nhiệt độ/ẩm/mực nước khi cảm biến hợp lệ)
  if (dhtValid) {
    data["temperature"] = temperature;
    data["humidity"] = humidity;
  }
  data["soilA"] = soilA;
  data["soilB"] = soilB;
  data["light"] = lightLevel;

  if (waterValid) {
    data["waterLevel"] = waterLevel;
    data["waterDistance"] = waterDistance;
  }

  // 2. Trạng thái 6 relay
  data["pump"] = pumpState;
  data["valveA"] = valveAState;
  data["valveB"] = valveBState;
  data["fan"] = fanState;
  data["lamp"] = lampState;
  data["mist"] = mistState;

  // 3. Chế độ hoạt động & Cảnh báo bảo vệ
  data["autoMode"] = autoMode;
  data["waterLocked"] = waterLocked;
  data["pumpTimeout"] = pumpTimeout;
  data["alarmActive"] = alarmActive;
  data["dhtValid"] = dhtValid;
  data["waterValid"] = waterValid;

  // 4. Các ngưỡng điều khiển hiện tại
  data["soilOn"] = soilOn;
  data["soilOff"] = soilOff;
  data["tempOn"] = tempOn;
  data["tempOff"] = tempOff;
  data["lightOn"] = lightOn;
  data["lightOff"] = lightOff;

  // 5. Thời gian bơm đang chạy & Cường độ sóng Wi-Fi
  data["pumpRuntime"] = pumpState ? (millis() - pumpStartTime) / 1000 : 0;
  data["wifiRSSI"] = WiFi.RSSI();

  char buffer[1024];
  if (measureJson(data) >= sizeof(buffer)) {
    Serial.println("[MQTT] Payload too large");
    return;
  }

  serializeJson(data, buffer, sizeof(buffer));

  if (mqtt.publish(telemetryTopic.c_str(), buffer, false)) {
    Serial.println("[MQTT] Telemetry sent");
    telemetryPending = false;
  } else {
    Serial.println("[MQTT] Publish failed");
  }
}

// ============================================================================
// 25. NHẬN VÀ XỬ LÝ LỆNH ĐIỀU KHIỂN TỪ XA (RPC) TỪ HIVEMQ -> SPRING BOOT
// ============================================================================

void publishRpcErrorResponse(const String& responseTopic, const String& requestId,
                             const String& method, const char* message,
                             bool duplicateFlag, bool expiredFlag) {
  JsonDocument response;
  response["requestId"] = requestId;
  if (method.length() > 0) {
    response["method"] = method;
  }
  response["success"] = false;
  response["message"] = message;
  if (duplicateFlag) response["duplicate"] = true;
  if (expiredFlag) response["expired"] = true;

  char responseBuffer[384];
  serializeJson(response, responseBuffer, sizeof(responseBuffer));
  mqtt.publish(responseTopic.c_str(), responseBuffer, false); // Không retain RPC response
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  Serial.println();
  Serial.println("[RPC] Received command");

  String topicStr = String(topic);
  if (!topicStr.startsWith(rpcRequestPrefix)) {
    Serial.println("[RPC] Unexpected topic ignored");
    return;
  }

  String requestId = topicStr.substring(rpcRequestPrefix.length());
  if (!isValidRequestId(requestId)) {
    Serial.println("[RPC] Invalid requestId in topic");
    return;
  }

  String responseTopic = rpcResponsePrefix + requestId;

  if (length == 0 || length > RPC_MAX_PAYLOAD_LEN) {
    Serial.println("[RPC] Invalid payload length");
    publishRpcErrorResponse(responseTopic, requestId, "", "Invalid payload length", false, false);
    return;
  }

  JsonDocument doc;
  DeserializationError error = deserializeJson(doc, payload, length);
  if (error || !doc.is<JsonObject>()) {
    Serial.println("[RPC] Invalid JSON");
    publishRpcErrorResponse(responseTopic, requestId, "", "Invalid JSON payload", false, false);
    return;
  }

  String method = doc["method"] | "";
  if (method.length() == 0) {
    publishRpcErrorResponse(responseTopic, requestId, "", "Missing RPC method", false, false);
    return;
  }

  // Chống thực thi lệnh trùng lặp khi mạng bất ổn
  if (isDuplicateRequestId(requestId)) {
    Serial.println("[RPC] Duplicate requestId ignored");
    publishRpcErrorResponse(responseTopic, requestId, method, "Duplicate requestId ignored", true, false);
    return;
  }

  // Không thực thi lệnh đã hết hạn nếu payload có expiresAt (epoch ms) và đã đồng bộ NTP
  if (!doc["expiresAt"].isNull() && isNtpSynced()) {
    long long expiresAtMs = doc["expiresAt"].as<long long>();
    long long nowMs = (long long)time(nullptr) * 1000LL;
    if (expiresAtMs > 0 && nowMs > expiresAtMs) {
      Serial.println("[RPC] Expired command rejected");
      rememberRequestId(requestId);
      publishRpcErrorResponse(responseTopic, requestId, method, "Command expired", false, true);
      return;
    }
  }

  rememberRequestId(requestId);

  JsonVariant params = doc["params"];
  bool success = true;
  String message = "OK";
  bool irrigationSafe = sensorsReady && waterValid && !waterLocked && !pumpTimeout;

  // --- NHÓM 1: HÀM GET ĐỂ ĐỒNG BỘ TRẠNG THÁI ---
  bool isGetter = true;
  bool stateValue = false;

  if (method == "getPump") stateValue = pumpState;
  else if (method == "getValveA") stateValue = valveAState;
  else if (method == "getValveB") stateValue = valveBState;
  else if (method == "getFan") stateValue = fanState;
  else if (method == "getLamp") stateValue = lampState;
  else if (method == "getMist") stateValue = mistState;
  else if (method == "getAutoMode") stateValue = autoMode;
  else isGetter = false;

  if (isGetter) {
    JsonDocument getResp;
    getResp["requestId"] = requestId;
    getResp["method"] = method;
    getResp["success"] = true;
    getResp["value"] = stateValue;
    getResp["message"] = "OK";
    char buf[256];
    serializeJson(getResp, buf, sizeof(buf));
    mqtt.publish(responseTopic.c_str(), buf, false);
    return;
  }

  // --- NHÓM 2: HÀM SET CÀI ĐẶT NGƯỠNG TỰ ĐỘNG (THAM SỐ DẠNG SỐ) ---
  bool numericMethod =
    method == "setSoilThreshold" || method == "setSoilOn" || method == "setSoilOff" ||
    method == "setTempOn" || method == "setTempOff" ||
    method == "setLightOn" || method == "setLightOff";

  bool numericValid = params.is<int>() || params.is<float>();
  bool booleanValid = params.is<bool>();
  bool value = params.as<bool>();

  if (numericMethod) {
    if (!numericValid) {
      success = false;
      message = "Invalid number";
    } else {
      float number = params.as<float>();

      if (method == "setSoilOn" || method == "setSoilThreshold") {
        if (number >= 0 && number < soilOff && floor(number) == number) soilOn = (int)number;
        else success = false;
      } else if (method == "setSoilOff") {
        if (number > soilOn && number <= 100 && floor(number) == number) soilOff = (int)number;
        else success = false;
      } else if (method == "setTempOn") {
        if (number > tempOff && number <= 60) tempOn = number;
        else success = false;
      } else if (method == "setTempOff") {
        if (number >= 0 && number < tempOn) tempOff = number;
        else success = false;
      } else if (method == "setLightOn") {
        if (number >= 0 && number < lightOff && floor(number) == number) lightOn = (int)number;
        else success = false;
      } else if (method == "setLightOff") {
        if (number > lightOn && number <= 100 && floor(number) == number) lightOff = (int)number;
        else success = false;
      }

      if (!success) message = "Invalid threshold";
    }
  }
  // --- NHÓM 3: CÁC LỆNH ĐIỀU KHIỂN THIẾT BỊ (THAM SỐ BOOLEAN TRUE/FALSE) ---
  else if (!booleanValid) {
    success = false;
    message = "Boolean parameter required";
  } else if (method == "setAutoMode") {
    setMode(value);
  } else if (method == "allOff") {
    if (value) {
      setMode(false);
      clearRequests();
      setPumpOutput(false);
    }
  } else if (method == "stopWater") {
    if (value) {
      autoMode = false;
      requestPump = false;
      requestValveA = false;
      requestValveB = false;
      setPumpOutput(false);
    }
  } else if (method == "resetAlarm") {
    if (value) {
      if (waterValid && !waterLocked) {
        pumpTimeout = false;
        buzzerMuted = false;
      } else {
        success = false;
        message = "Water level unsafe";
      }
    }
  } else if (method == "muteAlarm") {
    buzzerMuted = value;
  } else if (autoMode) {
    // Phải chuyển sang chế độ Manual trước khi điều khiển tay từng thiết bị
    success = false;
    message = "Switch to MANUAL first";
  } else if (method == "setPump") {
    if (value && !irrigationSafe) { success = false; message = "Irrigation locked"; }
    else if (value && !requestValveA && !requestValveB) { success = false; message = "Open valve first"; }
    else requestPump = value;
  } else if (method == "setValveA") {
    if (value && !irrigationSafe) { success = false; message = "Irrigation locked"; }
    else requestValveA = value;
  } else if (method == "setValveB") {
    if (value && !irrigationSafe) { success = false; message = "Irrigation locked"; }
    else requestValveB = value;
  } else if (method == "setFan") {
    requestFan = value;
  } else if (method == "setLamp") {
    requestLamp = value;
  } else if (method == "setMist") {
    requestMist = value;
  } else if (method == "irrigateA" || method == "irrigateB" || method == "irrigateBoth") {
    if (value && !irrigationSafe) {
      success = false;
      message = "Irrigation locked";
    } else if (value) {
      requestValveA = method != "irrigateB";
      requestValveB = method != "irrigateA";
      requestPump = true;
    } else {
      requestPump = false;
      requestValveA = false;
      requestValveB = false;
    }
  } else {
    success = false;
    message = "Unknown RPC method";
  }

  if (!requestValveA && !requestValveB) {
    requestPump = false;
  }

  // Thực thi ngay thay đổi ra phần cứng
  processAutoMode();
  applyOutputs();
  publishAlarmEvents();

  // Gửi JSON phản hồi kết quả thực thi RPC chuẩn hóa về HiveMQ
  JsonDocument response;
  response["requestId"] = requestId;
  response["method"] = method;
  response["success"] = success;
  response["message"] = message;
  response["pump"] = pumpState;
  response["valveA"] = valveAState;
  response["valveB"] = valveBState;
  response["fan"] = fanState;
  response["lamp"] = lampState;
  response["mist"] = mistState;
  response["autoMode"] = autoMode;
  response["alarmActive"] = alarmActive;
  response["waterLocked"] = waterLocked;
  response["pumpTimeout"] = pumpTimeout;

  char responseBuffer[512];
  serializeJson(response, responseBuffer, sizeof(responseBuffer));
  mqtt.publish(responseTopic.c_str(), responseBuffer, false); // Không dùng retained cho RPC

  Serial.print("[RPC] Method: ");
  Serial.println(method);
  Serial.print("[RPC] Result: ");
  Serial.println(message);

  telemetryPending = true; // Đẩy telemetry cập nhật ngay sau khi nhận lệnh RPC
}

// ============================================================================
// 26. QUẢN LÝ KẾT NỐI WI-FI VÀ HIVEMQ TỰ ĐỘNG KHÔI PHỤC
// ============================================================================

void setupNetwork() {
  initMqttTopicsAndClientId();
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD, 6); // Kênh 6 tối ưu tốc độ bắt Wi-Fi trên Wokwi
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(mqttCallback);
  mqtt.setBufferSize(SMARTFARM_MQTT_BUFFER_SIZE); // Tăng bộ đệm MQTT để chứa đủ gói JSON nhiều trường dữ liệu
  mqtt.setKeepAlive(60);
  mqtt.setSocketTimeout(5);
  lastWiFiAttempt = millis();
  Serial.println("[WiFi] Connecting...");
}

void publishOnlineStatus() {
  JsonDocument doc;
  doc["online"] = true;
  doc["deviceId"] = DEVICE_ID;
  doc["firmwareVersion"] = FIRMWARE_VERSION;
  doc["autoMode"] = autoMode;
  doc["wifiRSSI"] = WiFi.RSSI();
  char buf[256];
  serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(statusTopic.c_str(), buf, true);
}

void connectMQTT() {
  if (WiFi.status() != WL_CONNECTED || mqtt.connected()) return;

  const char* lwtPayload = "{\"online\":false,\"reason\":\"lwt\"}";
  bool connected = false;

#if MQTT_USE_AUTH
  connected = mqtt.connect(mqttClientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
                           statusTopic.c_str(), 1, true, lwtPayload);
#else
  connected = mqtt.connect(mqttClientId.c_str(), nullptr, nullptr,
                           statusTopic.c_str(), 1, true, lwtPayload);
#endif

  if (connected) {
    if (!mqtt.subscribe(rpcRequestTopicFilter.c_str(), 1)) {
      mqtt.disconnect();
      Serial.println("[MQTT] Subscribe failed");
      return;
    }
    Serial.println("[MQTT] Connected to HiveMQ! RPC subscribed");
    publishOnlineStatus();
    telemetryPending = true;
    alarmBaselineInit = false; // Đồng bộ trạng thái cảnh báo sau khi kết nối lại
  } else {
    Serial.printf("[MQTT] Connect failed, state: %d\n", mqtt.state());
  }
}

void processNetwork() {
  unsigned long now = millis();
  static bool wifiWasConnected = false;

  if (WiFi.status() != WL_CONNECTED) {
    if (wifiWasConnected) {
      wifiWasConnected = false;
      mqtt.disconnect();
      Serial.println("[WiFi] Disconnected - continuing local control");
    }
    if (now - lastWiFiAttempt >= RECONNECT_INTERVAL) {
      lastWiFiAttempt = now;
      WiFi.reconnect();
    }
    return;
  }

  if (!wifiWasConnected) {
    wifiWasConnected = true;
    Serial.println("[WiFi] Connected!");
    Serial.println(WiFi.localIP());
    if (!ntpStarted) {
      ntpStarted = true;
      configTime(0, 0, "pool.ntp.org", "time.nist.gov");
    }
    lastMQTTAttempt = now - RECONNECT_INTERVAL;
  }

  if (!mqtt.connected() && now - lastMQTTAttempt >= RECONNECT_INTERVAL) {
    lastMQTTAttempt = now;
    connectMQTT();
  }

  if (!mqtt.connected()) return;
  mqtt.loop();
  if (!mqtt.connected()) return;

  publishAlarmEvents();

  now = millis();
  // Gửi dữ liệu định kỳ 3s/lần hoặc gửi ngay sau 250ms nếu có thao tác điều khiển mới
  if (now - lastMQTTSend >= MQTT_INTERVAL || (telemetryPending && now - lastMQTTSend >= 250)) {
    lastMQTTSend = now;
    sendTelemetry();
  }
}

// ============================================================================
// 27. HÀM SETUP (CHẠY 1 LẦN KHI KHỞI ĐỘNG ESP32)
// ============================================================================

void setup() {
  Serial.begin(115200);
  setupPins();
  dht.begin();
  Wire.begin(SDA_PIN, SCL_PIN);

  lcd.init();
  lcd.backlight();
  lcdLine(0, "SMART FARM LAB 3.1");
  lcdLine(1, "Initializing...");
  lcdLine(2, "Please wait");

  // Chờ 2.2 giây để cảm biến DHT22 ổn định nguồn trước lần đọc đầu tiên
  delay(2200);

  readSensors();
  readWaterSensor();

  lastSensorRead = millis();
  lastWaterRead = millis();

  processAutoMode();
  applyOutputs();

  setupNetwork();
  updateLCD();

  Serial.println("SMART FARM READY!");
  printHelp();
  printStatus();
}

// ============================================================================
// 28. HÀM LOOP (VÒNG LẶP CHÍNH ĐA TÁC VỤ KHÔNG CHẶN)
// ============================================================================

void loop() {
  unsigned long now = millis();

  // 1. Kiểm tra mực nước bể chứa mỗi 0.5 giây
  if (now - lastWaterRead >= WATER_INTERVAL) {
    lastWaterRead = now;
    readWaterSensor();
  }

  // 2. Đọc các cảm biến môi trường mỗi 2.5 giây
  if (now - lastSensorRead >= SENSOR_INTERVAL) {
    lastSensorRead = now;
    readSensors();
  }

  // 3. Xử lý logic điều khiển tự động và kiểm tra khóa an toàn
  processAutoMode();
  applyOutputs();

  // 4. Đọc lệnh nhập từ Serial Monitor và cập nhật lại đầu ra
  processSerial();
  processAutoMode();
  applyOutputs();

  // 5. Cập nhật âm thanh còi cảnh báo & màn hình LCD
  updateBuzzer();
  if (now - lastLCDUpdate >= LCD_INTERVAL) {
    lastLCDUpdate = now;
    updateLCD();
  }

  // 6. In thông số định kỳ ra Serial Monitor
  if (now - lastSerialUpdate >= SERIAL_INTERVAL) {
    lastSerialUpdate = now;
    printStatus();
  }

  // 7. Duy trì kết nối Wi-Fi, gửi Telemetry và lắng nghe lệnh RPC từ HiveMQ
  processNetwork();
  delay(5);
}
