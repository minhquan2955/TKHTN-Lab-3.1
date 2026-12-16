package com.smartfarm.dto;

import java.time.Instant;

public record TelemetryStatisticsResponse(
        Long deviceId,
        Instant from,
        Instant to,
        long recordCount,
        MetricStats temperature,
        MetricStats humidity,
        MetricStats soilA,
        MetricStats soilB,
        MetricStats light,
        MetricStats waterLevel,
        Integer maxPumpRuntime
) {
    public record MetricStats(Double min, Double max, Double avg) {}
}
