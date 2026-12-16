package com.smartfarm.mqtt;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.service.AlarmService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class AlarmMessageHandler {
    private static final Logger log = LoggerFactory.getLogger(AlarmMessageHandler.class);
    private final DeviceRepository deviceRepository;
    private final AlarmService alarmService;

    public AlarmMessageHandler(DeviceRepository deviceRepository, AlarmService alarmService) {
        this.deviceRepository = deviceRepository;
        this.alarmService = alarmService;
    }

    public void handle(String deviceCode, JsonNode payload) {
        String type = payload.path("type").asText("");
        if (type.isBlank()) {
            log.warn("Bản tin alarm thiếu field type cho device={}", deviceCode);
            return;
        }
        boolean active = payload.path("active").asBoolean(true);
        String severityStr = payload.path("severity").asText("HIGH").toUpperCase();
        String message = payload.path("message").asText("Cảnh báo từ thiết bị ESP32");

        AlarmSeverity severity;
        try {
            severity = AlarmSeverity.valueOf(severityStr);
        } catch (IllegalArgumentException ex) {
            severity = AlarmSeverity.HIGH;
        }

        final AlarmSeverity resolvedSeverity = severity;
        deviceRepository.findByDeviceCode(deviceCode).ifPresent(device -> {
            if (active) {
                alarmService.raiseOrKeepOpen(device, type, resolvedSeverity, message);
            } else {
                alarmService.resolveOpen(device, type);
            }
        });
    }
}
