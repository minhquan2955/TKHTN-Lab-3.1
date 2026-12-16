-- Smart Farm IoT Lab 3.1 - Initial MySQL Schema (InnoDB, UTF8MB4)
-- Compatible with MySQL 8.4 and H2 MODE=MySQL for unit/integration testing

CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL,
    email VARCHAR(150) NOT NULL,
    full_name VARCHAR(120) NULL,
    password_hash VARCHAR(255) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(32) NOT NULL,
    CONSTRAINT uq_roles_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_roles (
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE refresh_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_refresh_tokens_user_revoked ON refresh_tokens(user_id, revoked);

CREATE TABLE farms (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NULL,
    location VARCHAR(255) NULL,
    owner_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_farms_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE farm_members (
    farm_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (farm_id, user_id),
    CONSTRAINT fk_farm_members_farm FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE CASCADE,
    CONSTRAINT fk_farm_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE devices (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    farm_id BIGINT NOT NULL,
    device_code VARCHAR(64) NOT NULL,
    device_name VARCHAR(120) NOT NULL,
    device_type VARCHAR(64) NOT NULL DEFAULT 'ESP32_SMART_FARM',
    firmware_version VARCHAR(64) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OFFLINE',
    last_seen_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_devices_code UNIQUE (device_code),
    CONSTRAINT fk_devices_farm FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_devices_farm_status ON devices(farm_id, status);

CREATE TABLE telemetry (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    temperature DOUBLE NULL,
    humidity DOUBLE NULL,
    soil_a INT NULL,
    soil_b INT NULL,
    light_level INT NULL,
    water_level INT NULL,
    water_distance DOUBLE NULL,
    pump_state BOOLEAN NOT NULL,
    valve_a_state BOOLEAN NOT NULL,
    valve_b_state BOOLEAN NOT NULL,
    fan_state BOOLEAN NOT NULL,
    lamp_state BOOLEAN NOT NULL,
    mist_state BOOLEAN NOT NULL,
    auto_mode BOOLEAN NOT NULL,
    alarm_active BOOLEAN NOT NULL,
    water_locked BOOLEAN NOT NULL,
    pump_timeout BOOLEAN NOT NULL,
    dht_valid BOOLEAN NOT NULL,
    water_valid BOOLEAN NOT NULL,
    pump_runtime INT NOT NULL DEFAULT 0,
    wifi_rssi INT NULL,
    soil_on INT NULL,
    soil_off INT NULL,
    temp_on DOUBLE NULL,
    temp_off DOUBLE NULL,
    light_on INT NULL,
    light_off INT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_telemetry_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_telemetry_device_recorded ON telemetry(device_id, recorded_at DESC);

CREATE TABLE actuator_states (
    device_id BIGINT PRIMARY KEY,
    pump_state BOOLEAN NOT NULL DEFAULT FALSE,
    valve_a_state BOOLEAN NOT NULL DEFAULT FALSE,
    valve_b_state BOOLEAN NOT NULL DEFAULT FALSE,
    fan_state BOOLEAN NOT NULL DEFAULT FALSE,
    lamp_state BOOLEAN NOT NULL DEFAULT FALSE,
    mist_state BOOLEAN NOT NULL DEFAULT FALSE,
    auto_mode BOOLEAN NOT NULL DEFAULT TRUE,
    alarm_active BOOLEAN NOT NULL DEFAULT FALSE,
    water_locked BOOLEAN NOT NULL DEFAULT TRUE,
    pump_timeout BOOLEAN NOT NULL DEFAULT FALSE,
    dht_valid BOOLEAN NOT NULL DEFAULT FALSE,
    water_valid BOOLEAN NOT NULL DEFAULT FALSE,
    pump_runtime INT NOT NULL DEFAULT 0,
    temperature DOUBLE NULL,
    humidity DOUBLE NULL,
    soil_a INT NULL,
    soil_b INT NULL,
    light_level INT NULL,
    water_level INT NULL,
    water_distance DOUBLE NULL,
    wifi_rssi INT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_actuator_states_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE command_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    device_id BIGINT NOT NULL,
    method VARCHAR(64) NOT NULL,
    params_json VARCHAR(512) NULL,
    requested_by BIGINT NULL,
    requested_by_username VARCHAR(64) NULL,
    status VARCHAR(20) NOT NULL,
    response_payload TEXT NULL,
    error_message VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL,
    CONSTRAINT uq_command_logs_request_id UNIQUE (request_id),
    CONSTRAINT fk_command_logs_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_command_logs_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_command_logs_device_created ON command_logs(device_id, created_at DESC);
CREATE INDEX idx_command_logs_status_expires ON command_logs(status, expires_at);

CREATE TABLE alarms (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    alarm_type VARCHAR(64) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    message VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    acknowledged_by BIGINT NULL,
    acknowledged_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_alarms_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
    CONSTRAINT fk_alarms_ack_user FOREIGN KEY (acknowledged_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_alarms_device_type_status ON alarms(device_id, alarm_type, status);
CREATE INDEX idx_alarms_created ON alarms(created_at DESC);

CREATE TABLE farm_configs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    farm_id BIGINT NOT NULL,
    soil_on INT NOT NULL DEFAULT 30,
    soil_off INT NOT NULL DEFAULT 60,
    temp_on DOUBLE NOT NULL DEFAULT 35.0,
    temp_off DOUBLE NOT NULL DEFAULT 32.0,
    light_on INT NOT NULL DEFAULT 30,
    light_off INT NOT NULL DEFAULT 40,
    humidity_on DOUBLE NOT NULL DEFAULT 40.0,
    humidity_off DOUBLE NOT NULL DEFAULT 60.0,
    water_min INT NOT NULL DEFAULT 15,
    water_recover INT NOT NULL DEFAULT 20,
    max_pump_runtime_sec INT NOT NULL DEFAULT 60,
    auto_mode BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_farm_configs_farm UNIQUE (farm_id),
    CONSTRAINT fk_farm_configs_farm FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE device_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    details VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_device_events_device FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_device_events_device_created ON device_events(device_id, created_at DESC);

CREATE TABLE audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    username VARCHAR(64) NULL,
    action VARCHAR(80) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(64) NULL,
    details VARCHAR(1000) NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
