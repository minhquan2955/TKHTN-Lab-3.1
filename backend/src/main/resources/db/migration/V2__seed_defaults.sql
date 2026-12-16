-- Seed roles and default Lab 3.1 Farm & ESP32 Device
INSERT INTO roles (name) VALUES ('ROLE_ADMIN'), ('ROLE_OPERATOR'), ('ROLE_VIEWER');

INSERT INTO farms (id, name, description, location)
VALUES (1, 'Nông trại Thông minh Lab 3.1', 'Hệ thống mô phỏng nông trại thông minh ESP32 Wokwi với 2 khu vực tưới A/B', 'Phòng Lab 3.1 - IoT');

INSERT INTO farm_configs (farm_id, soil_on, soil_off, temp_on, temp_off, light_on, light_off, humidity_on, humidity_off, water_min, water_recover, max_pump_runtime_sec, auto_mode)
VALUES (1, 30, 60, 35.0, 32.0, 30, 40, 40.0, 60.0, 15, 20, 60, TRUE);

INSERT INTO devices (id, farm_id, device_code, device_name, device_type, firmware_version, status)
VALUES (1, 1, 'esp32-farm-01', 'Bộ điều khiển ESP32 Khu A-B', 'ESP32_SMART_FARM', '2.0.0-hivemq', 'OFFLINE');

INSERT INTO actuator_states (device_id) VALUES (1);
