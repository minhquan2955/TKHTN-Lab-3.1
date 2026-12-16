package com.smartfarm.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartfarm.entity.AlarmStatus;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.repository.AlarmRepository;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.repository.TelemetryRepository;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class TelemetryServiceTest {

    @Autowired private TelemetryService telemetryService;
    @Autowired private DeviceRepository deviceRepository;
    @Autowired private TelemetryRepository telemetryRepository;
    @Autowired private AlarmRepository alarmRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private ObjectMapper objectMapper;

    private void authenticateAsAdmin() {
        var admin = userRepository.findByUsername("admin").orElseThrow();
        var principal = new UserPrincipal(admin);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    @Test
    void ingestValidTelemetryAndNullInvalidSensorsWithoutWritingZero() throws Exception {
        authenticateAsAdmin();

        String validJson = """
                {
                  "temperature": 29.5,
                  "humidity": 68.0,
                  "soilA": 28,
                  "soilB": 62,
                  "light": 75,
                  "waterLevel": 80,
                  "waterDistance": 20.0,
                  "pump": true,
                  "valveA": true,
                  "valveB": false,
                  "fan": false,
                  "lamp": false,
                  "mist": false,
                  "autoMode": true,
                  "alarmActive": false,
                  "waterLocked": false,
                  "pumpTimeout": false,
                  "dhtValid": true,
                  "waterValid": true,
                  "pumpRuntime": 5,
                  "wifiRSSI": -55
                }
                """;
        telemetryService.ingestFromMqtt("esp32-farm-01", objectMapper.readTree(validJson));

        var device = deviceRepository.findByDeviceCode("esp32-farm-01").orElseThrow();
        assertThat(device.getStatus()).isEqualTo(DeviceStatus.ONLINE);

        var latest = telemetryService.getLatest(device.getId()).orElseThrow();
        assertThat(latest.temperature()).isEqualTo(29.5);
        assertThat(latest.waterLevel()).isEqualTo(80);
        assertThat(latest.pump()).isTrue();

        // Now ingest invalid DHT & HC-SR04 (must store NULL, NOT 0)
        String invalidSensorJson = """
                {
                  "soilA": 45,
                  "soilB": 55,
                  "light": 50,
                  "pump": false,
                  "valveA": false,
                  "valveB": false,
                  "fan": false,
                  "lamp": false,
                  "mist": false,
                  "autoMode": true,
                  "alarmActive": true,
                  "waterLocked": true,
                  "pumpTimeout": false,
                  "dhtValid": false,
                  "waterValid": false,
                  "pumpRuntime": 0
                }
                """;
        telemetryService.ingestFromMqtt("esp32-farm-01", objectMapper.readTree(invalidSensorJson));

        var afterInvalid = telemetryRepository.findTopByDeviceIdOrderByRecordedAtDescIdDesc(device.getId()).orElseThrow();
        assertThat(afterInvalid.getTemperature()).isNull();
        assertThat(afterInvalid.getHumidity()).isNull();
        assertThat(afterInvalid.getWaterLevel()).isNull();
        assertThat(afterInvalid.getWaterDistance()).isNull();
        assertThat(afterInvalid.isDhtValid()).isFalse();
        assertThat(afterInvalid.isWaterValid()).isFalse();

        // Ingest duplicate invalid payload -> must NOT create duplicate open alarms
        telemetryService.ingestFromMqtt("esp32-farm-01", objectMapper.readTree(invalidSensorJson));
        long activeCount = alarmRepository.countByDeviceIdInAndStatus(List.of(device.getId()), AlarmStatus.ACTIVE);
        assertThat(activeCount).isEqualTo(2); // WATER_SENSOR_ERROR + DHT_SENSOR_ERROR

        // Statistics & CSV export work with nulls
        var stats = telemetryService.getStatistics(device.getId(), null, null);
        assertThat(stats.recordCount()).isEqualTo(3);
        assertThat(stats.temperature().avg()).isEqualTo(29.5);

        String csv = new String(telemetryService.exportCsv(device.getId(), null, null), StandardCharsets.UTF_8);
        assertThat(csv).contains("recordedAt,deviceCode,temperature");
        assertThat(csv).contains("esp32-farm-01,29.5,68.0");
    }
}
