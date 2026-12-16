package com.smartfarm.mqtt;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartfarm.service.DevicePresenceService;
import org.springframework.stereotype.Component;

@Component
public class DeviceStatusHandler {
    private final DevicePresenceService presenceService;

    public DeviceStatusHandler(DevicePresenceService presenceService) {
        this.presenceService = presenceService;
    }

    public void handle(String deviceCode, JsonNode payload) {
        boolean online = payload.path("online").asBoolean(false);
        String fw = payload.path("firmwareVersion").asText(null);
        String reason = payload.path("reason").asText(online ? "connected" : "disconnected");
        presenceService.handleStatusMessage(deviceCode, online, fw, reason);
    }
}
