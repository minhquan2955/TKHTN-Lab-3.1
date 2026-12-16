package com.smartfarm.event;

import com.smartfarm.dto.AlarmResponse;
import com.smartfarm.dto.CommandResponse;
import com.smartfarm.dto.DeviceResponse;
import com.smartfarm.dto.TelemetryResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

@Component
public class RealtimeEventPublisher {
    private static final Logger log = LoggerFactory.getLogger(RealtimeEventPublisher.class);
    private final SimpMessagingTemplate messagingTemplate;

    public RealtimeEventPublisher(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publishTelemetry(Long deviceId, TelemetryResponse telemetry) {
        safeSend("/topic/telemetry/" + deviceId, telemetry);
        safeSend("/topic/dashboard", Map.of(
                "eventType", "TELEMETRY",
                "deviceId", deviceId,
                "payload", telemetry,
                "timestamp", Instant.now()
        ));
    }

    public void publishDeviceStatus(Long deviceId, DeviceResponse device) {
        safeSend("/topic/devices/" + deviceId + "/status", device);
        safeSend("/topic/dashboard", Map.of(
                "eventType", "DEVICE_STATUS",
                "deviceId", deviceId,
                "status", device.status(),
                "payload", device,
                "timestamp", Instant.now()
        ));
    }

    public void publishCommandUpdate(Long deviceId, CommandResponse command) {
        safeSend("/topic/commands/" + deviceId, command);
        safeSend("/topic/dashboard", Map.of(
                "eventType", "COMMAND_UPDATE",
                "deviceId", deviceId,
                "payload", command,
                "timestamp", Instant.now()
        ));
    }

    public void publishAlarm(Long deviceId, AlarmResponse alarm) {
        safeSend("/topic/alarms/" + deviceId, alarm);
        safeSend("/topic/dashboard", Map.of(
                "eventType", "ALARM",
                "deviceId", deviceId,
                "payload", alarm,
                "timestamp", Instant.now()
        ));
    }

    private void safeSend(String destination, Object payload) {
        try {
            messagingTemplate.convertAndSend(destination, payload);
        } catch (Exception e) {
            log.warn("Không thể phát sự kiện WebSocket tới {}: {}", destination, e.getMessage());
        }
    }
}
