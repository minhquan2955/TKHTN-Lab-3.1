package com.smartfarm.dto;

import java.time.Instant;
import java.util.List;

public record DashboardSummaryResponse(
        long totalFarms,
        long totalDevices,
        long onlineDevices,
        long offlineDevices,
        long activeAlarms,
        boolean mqttConnected,
        String mqttBrokerUrl,
        String mqttNamespace,
        int offlineTimeoutSeconds,
        Instant serverTime,
        List<DeviceResponse> devices,
        List<AlarmResponse> latestAlarms,
        List<CommandResponse> recentCommands
) {}
