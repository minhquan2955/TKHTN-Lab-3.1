package com.smartfarm.dto;

import java.time.Instant;

public record FarmConfigResponse(
        Long id,
        Long farmId,
        int soilOn,
        int soilOff,
        double tempOn,
        double tempOff,
        int lightOn,
        int lightOff,
        double humidityOn,
        double humidityOff,
        int waterMin,
        int waterRecover,
        int maxPumpRuntimeSec,
        boolean autoMode,
        Instant updatedAt
) {}
