package com.smartfarm.dto;

import com.smartfarm.entity.DeviceStatus;
import java.time.Instant;

public record DeviceResponse(
        Long id,
        Long farmId,
        String farmName,
        String deviceCode,
        String deviceName,
        String deviceType,
        String firmwareVersion,
        DeviceStatus status,
        Instant lastSeenAt,
        Instant createdAt,
        ActuatorStateDto actuatorState
) {
    public record ActuatorStateDto(
            boolean pumpState,
            boolean valveAState,
            boolean valveBState,
            boolean fanState,
            boolean lampState,
            boolean mistState,
            boolean autoMode,
            boolean alarmActive,
            boolean waterLocked,
            boolean pumpTimeout,
            boolean dhtValid,
            boolean waterValid,
            int pumpRuntime,
            Double temperature,
            Double humidity,
            Integer soilA,
            Integer soilB,
            Integer lightLevel,
            Integer waterLevel,
            Double waterDistance,
            Integer wifiRssi,
            Instant updatedAt
    ) {}
}
