package com.smartfarm.dto;

import com.smartfarm.entity.CommandStatus;
import java.time.Instant;

public record CommandResponse(
        Long id,
        String requestId,
        Long deviceId,
        String deviceCode,
        String method,
        String paramsJson,
        String requestedByUsername,
        CommandStatus status,
        String responsePayload,
        String errorMessage,
        Instant createdAt,
        Instant sentAt,
        Instant completedAt,
        Instant expiresAt
) {}
