package com.smartfarm.dto;

import java.time.Instant;

public record IrrigationSessionResponse(
        long firstSampleId,
        Zone zone,
        boolean autoModeAtStart,
        Instant firstSeenAt,
        Instant lastSeenAt,
        Instant stoppedAt,
        Outcome outcome
) {
    public enum Zone { A, B }

    public enum Outcome {
        RUNNING, STOPPED, LOW_WATER, WATER_SENSOR_ERROR, PUMP_TIMEOUT, UNCONFIRMED
    }
}
