package com.smartfarm.dto;

import java.time.Instant;

public record TelemetryResponse(
        Long id,
        Long deviceId,
        String deviceCode,
        Double temperature,
        Double humidity,
        Integer soilA,
        Integer soilB,
        Integer lightLevel,
        Integer waterLevel,
        Double waterDistance,
        boolean pump,
        boolean valveA,
        boolean valveB,
        boolean fan,
        boolean lamp,
        boolean mist,
        boolean autoMode,
        boolean alarmActive,
        boolean waterLocked,
        boolean pumpTimeout,
        boolean dhtValid,
        boolean waterValid,
        int pumpRuntime,
        Integer wifiRSSI,
        Integer soilOn,
        Integer soilOff,
        Double tempOn,
        Double tempOff,
        Integer lightOn,
        Integer lightOff,
        Instant recordedAt
) {}
