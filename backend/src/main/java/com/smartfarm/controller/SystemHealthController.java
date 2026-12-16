package com.smartfarm.controller;

import com.smartfarm.dto.SystemHealthResponse;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.mqtt.MqttConnectionManager;
import com.smartfarm.mqtt.MqttProperties;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.service.DevicePresenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;

@RestController
@RequestMapping("/api/v1/health")
@Tag(name = "Health Check", description = "Kiểm tra sức khỏe Backend, Database, MQTT Broker và thiết bị")
public class SystemHealthController {
    private final DataSource dataSource;
    private final MqttConnectionManager mqttConnectionManager;
    private final MqttProperties mqttProperties;
    private final DeviceRepository deviceRepository;
    private final DevicePresenceService presenceService;

    public SystemHealthController(
            DataSource dataSource,
            MqttConnectionManager mqttConnectionManager,
            MqttProperties mqttProperties,
            DeviceRepository deviceRepository,
            DevicePresenceService presenceService) {
        this.dataSource = dataSource;
        this.mqttConnectionManager = mqttConnectionManager;
        this.mqttProperties = mqttProperties;
        this.deviceRepository = deviceRepository;
        this.presenceService = presenceService;
    }

    @GetMapping("/system")
    @Operation(summary = "Trạng thái chi tiết Backend, MySQL, HiveMQ MQTT và thiết bị")
    public ResponseEntity<SystemHealthResponse> systemHealth() {
        String dbStatus = "DOWN";
        try (Connection conn = dataSource.getConnection()) {
            if (conn.isValid(2)) {
                dbStatus = "UP";
            }
        } catch (Exception ignored) {}

        String mqttStatus = !mqttProperties.isEnabled()
                ? "DISABLED"
                : (mqttConnectionManager.isConnected() ? "UP" : "DOWN");

        long onlineDevices = deviceRepository.countByStatus(DeviceStatus.ONLINE);
        long totalDevices = deviceRepository.count();

        return ResponseEntity.ok(new SystemHealthResponse(
                "UP",
                dbStatus,
                mqttStatus,
                mqttProperties.getBrokerUrl(),
                mqttProperties.getNamespace(),
                mqttConnectionManager.getClientId(),
                mqttConnectionManager.getLastError(),
                mqttConnectionManager.getLastConnectedAt(),
                onlineDevices,
                totalDevices,
                presenceService.getOfflineTimeoutSeconds(),
                Instant.now()
        ));
    }
}
