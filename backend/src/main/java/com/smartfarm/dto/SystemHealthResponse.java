package com.smartfarm.dto;

import java.time.Instant;

public record SystemHealthResponse(
        String backendStatus,
        String databaseStatus,
        String mqttStatus,
        String mqttBrokerUrl,
        String mqttNamespace,
        String mqttClientId,
        String mqttLastError,
        Instant mqttLastConnectedAt,
        long onlineDevices,
        long totalDevices,
        int offlineTimeoutSeconds,
        Instant serverTime
) {}
