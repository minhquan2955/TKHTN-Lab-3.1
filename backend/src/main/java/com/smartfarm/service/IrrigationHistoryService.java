package com.smartfarm.service;

import com.smartfarm.dto.IrrigationSessionResponse;
import com.smartfarm.dto.IrrigationSessionResponse.Outcome;
import com.smartfarm.dto.IrrigationSessionResponse.Zone;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.exception.BadRequestException;
import com.smartfarm.repository.DeviceEventRepository;
import com.smartfarm.repository.TelemetryRepository;
import com.smartfarm.repository.TelemetryRepository.IrrigationSample;
import com.smartfarm.security.AccessControlService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.NavigableSet;
import java.util.TreeSet;

@Service
public class IrrigationHistoryService {
    // The ESP32 publishes every 3 seconds. Leave room for delayed or missed samples.
    private static final Duration MAX_SAMPLE_GAP = Duration.ofSeconds(10);
    private static final int MAX_SESSIONS = 50;

    private final TelemetryRepository telemetryRepository;
    private final DeviceEventRepository deviceEventRepository;
    private final AccessControlService accessControlService;

    public IrrigationHistoryService(TelemetryRepository telemetryRepository,
                                    DeviceEventRepository deviceEventRepository,
                                    AccessControlService accessControlService) {
        this.telemetryRepository = telemetryRepository;
        this.deviceEventRepository = deviceEventRepository;
        this.accessControlService = accessControlService;
    }

    @Transactional(readOnly = true)
    public List<IrrigationSessionResponse> getSessions(Long deviceId, int hours) {
        var device = accessControlService.requireDeviceAccess(deviceId);
        if (hours < 1 || hours > 24) {
            throw new BadRequestException("Khoảng thời gian phải từ 1 đến 24 giờ");
        }

        Instant now = Instant.now();
        Instant from = now.minus(Duration.ofHours(hours));
        List<IrrigationSample> samples = telemetryRepository.findIrrigationSamples(deviceId, from, now);
        NavigableSet<Instant> offlineTimes = new TreeSet<>(deviceEventRepository.findOfflineTimes(deviceId, from, now));
        List<IrrigationSessionResponse> sessions = new ArrayList<>();
        for (Zone zone : Zone.values()) {
            collectSessions(sessions, samples, zone, offlineTimes, now, device.getStatus() == DeviceStatus.ONLINE);
        }
        return sessions.stream()
                .sorted(Comparator.comparing(IrrigationSessionResponse::firstSeenAt)
                        .thenComparingLong(IrrigationSessionResponse::firstSampleId).reversed())
                .limit(MAX_SESSIONS)
                .toList();
    }

    private void collectSessions(List<IrrigationSessionResponse> sessions, List<IrrigationSample> samples,
                                 Zone zone, NavigableSet<Instant> offlineTimes, Instant now, boolean online) {
        IrrigationSample start = null;
        IrrigationSample lastActive = null;
        for (IrrigationSample sample : samples) {
            boolean watering = sample.getPump() && (zone == Zone.A ? sample.getValveA() : sample.getValveB());
            if (start != null) {
                boolean interrupted = hasGap(lastActive.getRecordedAt(), sample.getRecordedAt(), offlineTimes)
                        || (watering && sample.getPumpRuntime() < lastActive.getPumpRuntime());
                if (interrupted || !watering) {
                    sessions.add(toSession(zone, start, lastActive, interrupted ? null : sample.getRecordedAt(),
                            interrupted ? Outcome.UNCONFIRMED : stopOutcome(sample)));
                    start = null;
                }
            }
            if (watering) {
                if (start == null) {
                    start = sample;
                }
                lastActive = sample;
            }
        }
        if (start != null) {
            boolean current = online && !hasGap(lastActive.getRecordedAt(), now, offlineTimes);
            sessions.add(toSession(zone, start, lastActive, null, current ? Outcome.RUNNING : Outcome.UNCONFIRMED));
        }
    }

    private boolean hasGap(Instant previous, Instant next, NavigableSet<Instant> offlineTimes) {
        Instant offline = offlineTimes.higher(previous);
        return Duration.between(previous, next).compareTo(MAX_SAMPLE_GAP) > 0
                || (offline != null && !offline.isAfter(next));
    }

    private Outcome stopOutcome(IrrigationSample sample) {
        if (sample.getPump()) return Outcome.STOPPED;
        if (!sample.getWaterValid() && sample.getWaterLocked()) return Outcome.WATER_SENSOR_ERROR;
        if (sample.getWaterLocked()) return Outcome.LOW_WATER;
        if (sample.getPumpTimeout()) return Outcome.PUMP_TIMEOUT;
        return Outcome.STOPPED;
    }

    private IrrigationSessionResponse toSession(Zone zone, IrrigationSample start, IrrigationSample lastActive,
                                                Instant stoppedAt, Outcome outcome) {
        return new IrrigationSessionResponse(start.getId(), zone, start.getAutoMode(), start.getRecordedAt(),
                lastActive.getRecordedAt(), stoppedAt, outcome);
    }
}
