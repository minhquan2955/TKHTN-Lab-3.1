package com.smartfarm.dto;

import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.entity.AlarmStatus;
import java.time.Instant;

public record AlarmResponse(
        Long id,
        Long deviceId,
        String deviceCode,
        String deviceName,
        String alarmType,
        AlarmSeverity severity,
        String message,
        AlarmStatus status,
        Long acknowledgedBy,
        Instant acknowledgedAt,
        Instant resolvedAt,
        Instant createdAt,
        Instant updatedAt
) {}
