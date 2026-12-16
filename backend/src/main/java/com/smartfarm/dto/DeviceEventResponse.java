package com.smartfarm.dto;

import java.time.Instant;

public record DeviceEventResponse(
        Long id,
        Long deviceId,
        String deviceCode,
        String eventType,
        String details,
        Instant createdAt
) {}
