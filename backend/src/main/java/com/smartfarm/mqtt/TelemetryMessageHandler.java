package com.smartfarm.mqtt;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartfarm.service.TelemetryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class TelemetryMessageHandler {
    private static final Logger log = LoggerFactory.getLogger(TelemetryMessageHandler.class);
    private final TelemetryService telemetryService;

    public TelemetryMessageHandler(TelemetryService telemetryService) {
        this.telemetryService = telemetryService;
    }

    public void handle(String deviceCode, JsonNode payload) {
        if (!payload.isObject()) {
            log.warn("Telemetry payload không phải JSON Object cho device={}", deviceCode);
            return;
        }
        telemetryService.ingestFromMqtt(deviceCode, payload);
    }
}
