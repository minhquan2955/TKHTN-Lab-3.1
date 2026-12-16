package com.smartfarm.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartfarm.dto.TelemetryResponse;
import com.smartfarm.dto.TelemetryStatisticsResponse;
import com.smartfarm.entity.*;
import com.smartfarm.event.RealtimeEventPublisher;
import com.smartfarm.repository.*;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.util.DtoMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class TelemetryService {
    private static final Logger log = LoggerFactory.getLogger(TelemetryService.class);

    private final TelemetryRepository telemetryRepository;
    private final ActuatorStateRepository actuatorStateRepository;
    private final DeviceRepository deviceRepository;
    private final DeviceEventRepository deviceEventRepository;
    private final FarmConfigRepository farmConfigRepository;
    private final AlarmService alarmService;
    private final AccessControlService accessControlService;
    private final RealtimeEventPublisher eventPublisher;
    private final DtoMapper dtoMapper;

    public TelemetryService(
            TelemetryRepository telemetryRepository,
            ActuatorStateRepository actuatorStateRepository,
            DeviceRepository deviceRepository,
            DeviceEventRepository deviceEventRepository,
            FarmConfigRepository farmConfigRepository,
            AlarmService alarmService,
            AccessControlService accessControlService,
            RealtimeEventPublisher eventPublisher,
            DtoMapper dtoMapper) {
        this.telemetryRepository = telemetryRepository;
        this.actuatorStateRepository = actuatorStateRepository;
        this.deviceRepository = deviceRepository;
        this.deviceEventRepository = deviceEventRepository;
        this.farmConfigRepository = farmConfigRepository;
        this.alarmService = alarmService;
        this.accessControlService = accessControlService;
        this.eventPublisher = eventPublisher;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public void ingestFromMqtt(String deviceCode, JsonNode payload) {
        Optional<Device> deviceOpt = deviceRepository.findByDeviceCode(deviceCode);
        if (deviceOpt.isEmpty()) {
            log.warn("Bỏ qua telemetry từ thiết bị chưa đăng ký: {}", deviceCode);
            return;
        }

        Device device = deviceOpt.get();
        Instant now = Instant.now();
        boolean wasOffline = device.getStatus() == DeviceStatus.OFFLINE;
        device.setLastSeenAt(now);
        if (wasOffline) {
            device.setStatus(DeviceStatus.ONLINE);
        }
        deviceRepository.save(device);

        if (wasOffline) {
            DeviceEvent event = new DeviceEvent();
            event.setDevice(device);
            event.setEventType("DEVICE_ONLINE");
            event.setDetails("Thiết bị kết nối lại và gửi telemetry");
            deviceEventRepository.save(event);
            alarmService.resolveOpen(device, "DEVICE_OFFLINE");
        }

        boolean dhtValid = payload.path("dhtValid").asBoolean(false);
        Double temperature = extractDoubleInRange(payload, "temperature", -40.0, 85.0);
        Double humidity = extractDoubleInRange(payload, "humidity", 0.0, 100.0);
        if (!dhtValid || temperature == null || humidity == null) {
            dhtValid = false;
            temperature = null;
            humidity = null;
        }

        boolean waterValid = payload.path("waterValid").asBoolean(false);
        Integer waterLevel = extractIntInRange(payload, "waterLevel", 0, 100);
        Double waterDistance = extractDoubleInRange(payload, "waterDistance", 0.0, 400.0);
        if (!waterValid || waterLevel == null || waterDistance == null) {
            waterValid = false;
            waterLevel = null;
            waterDistance = null;
        }

        Integer soilA = extractIntInRange(payload, "soilA", 0, 100);
        Integer soilB = extractIntInRange(payload, "soilB", 0, 100);
        Integer light = extractIntInRange(payload, "light", 0, 100);

        boolean pump = payload.path("pump").asBoolean(false);
        boolean valveA = payload.path("valveA").asBoolean(false);
        boolean valveB = payload.path("valveB").asBoolean(false);
        boolean fan = payload.path("fan").asBoolean(false);
        boolean lamp = payload.path("lamp").asBoolean(false);
        boolean mist = payload.path("mist").asBoolean(false);
        boolean autoMode = payload.path("autoMode").asBoolean(true);
        boolean alarmActive = payload.path("alarmActive").asBoolean(false);
        boolean waterLocked = payload.path("waterLocked").asBoolean(false);
        boolean pumpTimeout = payload.path("pumpTimeout").asBoolean(false);
        int pumpRuntime = Math.max(0, payload.path("pumpRuntime").asInt(0));
        Integer wifiRssi = payload.hasNonNull("wifiRSSI") && payload.get("wifiRSSI").isNumber()
                ? payload.get("wifiRSSI").asInt() : null;

        Integer soilOn = extractIntInRange(payload, "soilOn", 0, 100);
        Integer soilOff = extractIntInRange(payload, "soilOff", 0, 100);
        Double tempOn = extractDoubleInRange(payload, "tempOn", 0.0, 60.0);
        Double tempOff = extractDoubleInRange(payload, "tempOff", 0.0, 60.0);
        Integer lightOn = extractIntInRange(payload, "lightOn", 0, 100);
        Integer lightOff = extractIntInRange(payload, "lightOff", 0, 100);

        Telemetry telemetry = new Telemetry();
        telemetry.setDevice(device);
        telemetry.setTemperature(temperature);
        telemetry.setHumidity(humidity);
        telemetry.setSoilA(soilA);
        telemetry.setSoilB(soilB);
        telemetry.setLightLevel(light);
        telemetry.setWaterLevel(waterLevel);
        telemetry.setWaterDistance(waterDistance);
        telemetry.setPumpState(pump);
        telemetry.setValveAState(valveA);
        telemetry.setValveBState(valveB);
        telemetry.setFanState(fan);
        telemetry.setLampState(lamp);
        telemetry.setMistState(mist);
        telemetry.setAutoMode(autoMode);
        telemetry.setAlarmActive(alarmActive);
        telemetry.setWaterLocked(waterLocked);
        telemetry.setPumpTimeout(pumpTimeout);
        telemetry.setDhtValid(dhtValid);
        telemetry.setWaterValid(waterValid);
        telemetry.setPumpRuntime(pumpRuntime);
        telemetry.setWifiRssi(wifiRssi);
        telemetry.setSoilOn(soilOn);
        telemetry.setSoilOff(soilOff);
        telemetry.setTempOn(tempOn);
        telemetry.setTempOff(tempOff);
        telemetry.setLightOn(lightOn);
        telemetry.setLightOff(lightOff);
        telemetry.setRecordedAt(now);
        Telemetry saved = telemetryRepository.save(telemetry);

        ActuatorState state = actuatorStateRepository.findById(device.getId()).orElseGet(() -> {
            ActuatorState s = new ActuatorState();
            s.setDevice(device);
            return s;
        });
        state.setPumpState(pump);
        state.setValveAState(valveA);
        state.setValveBState(valveB);
        state.setFanState(fan);
        state.setLampState(lamp);
        state.setMistState(mist);
        state.setAutoMode(autoMode);
        state.setAlarmActive(alarmActive);
        state.setWaterLocked(waterLocked);
        state.setPumpTimeout(pumpTimeout);
        state.setDhtValid(dhtValid);
        state.setWaterValid(waterValid);
        state.setPumpRuntime(pumpRuntime);
        state.setTemperature(temperature);
        state.setHumidity(humidity);
        state.setSoilA(soilA);
        state.setSoilB(soilB);
        state.setLightLevel(light);
        state.setWaterLevel(waterLevel);
        state.setWaterDistance(waterDistance);
        state.setWifiRssi(wifiRssi);
        state.setUpdatedAt(now);
        actuatorStateRepository.save(state);

        syncFarmConfigFromTelemetry(device.getFarm().getId(), autoMode, soilOn, soilOff, tempOn, tempOff, lightOn, lightOff);
        syncAlarmsFromTelemetry(device, waterLocked, pumpTimeout, waterValid, dhtValid);

        if (wasOffline) {
            eventPublisher.publishDeviceStatus(device.getId(), dtoMapper.toDeviceResponse(device, state));
        }
        eventPublisher.publishTelemetry(device.getId(), dtoMapper.toTelemetryResponse(saved));
    }

    private void syncFarmConfigFromTelemetry(Long farmId, boolean autoMode, Integer soilOn, Integer soilOff,
                                             Double tempOn, Double tempOff, Integer lightOn, Integer lightOff) {
        farmConfigRepository.findByFarmId(farmId).ifPresent(cfg -> {
            boolean changed = cfg.isAutoMode() != autoMode;
            cfg.setAutoMode(autoMode);
            if (soilOn != null && soilOff != null && soilOn < soilOff) {
                if (cfg.getSoilOn() != soilOn || cfg.getSoilOff() != soilOff) changed = true;
                cfg.setSoilOn(soilOn);
                cfg.setSoilOff(soilOff);
            }
            if (tempOn != null && tempOff != null && tempOff < tempOn) {
                if (cfg.getTempOn() != tempOn || cfg.getTempOff() != tempOff) changed = true;
                cfg.setTempOn(tempOn);
                cfg.setTempOff(tempOff);
            }
            if (lightOn != null && lightOff != null && lightOn < lightOff) {
                if (cfg.getLightOn() != lightOn || cfg.getLightOff() != lightOff) changed = true;
                cfg.setLightOn(lightOn);
                cfg.setLightOff(lightOff);
            }
            if (changed) {
                farmConfigRepository.save(cfg);
            }
        });
    }

    private void syncAlarmsFromTelemetry(Device device, boolean waterLocked, boolean pumpTimeout,
                                         boolean waterValid, boolean dhtValid) {
        if (!waterValid) {
            alarmService.raiseOrKeepOpen(device, "WATER_SENSOR_ERROR", AlarmSeverity.HIGH,
                    "Cảm biến siêu âm HC-SR04 không phản hồi hoặc ngoài dải đo");
        } else {
            alarmService.resolveOpen(device, "WATER_SENSOR_ERROR");
        }

        if (waterLocked && waterValid) {
            alarmService.raiseOrKeepOpen(device, "LOW_WATER", AlarmSeverity.CRITICAL,
                    "Mực nước bể chứa thấp (<15%), hệ thống đã khóa bơm tưới");
        } else if (!waterLocked) {
            alarmService.resolveOpen(device, "LOW_WATER");
        }

        if (pumpTimeout) {
            alarmService.raiseOrKeepOpen(device, "PUMP_TIMEOUT", AlarmSeverity.CRITICAL,
                    "Máy bơm chạy vượt quá giới hạn an toàn 60 giây");
        } else {
            alarmService.resolveOpen(device, "PUMP_TIMEOUT");
        }

        if (!dhtValid) {
            alarmService.raiseOrKeepOpen(device, "DHT_SENSOR_ERROR", AlarmSeverity.MEDIUM,
                    "Cảm biến nhiệt độ/độ ẩm DHT22 trả về dữ liệu không hợp lệ");
        } else {
            alarmService.resolveOpen(device, "DHT_SENSOR_ERROR");
        }
    }

    @Transactional(readOnly = true)
    public Optional<TelemetryResponse> getLatest(Long deviceId) {
        accessControlService.requireDeviceAccess(deviceId);
        return telemetryRepository.findTopByDeviceIdOrderByRecordedAtDescIdDesc(deviceId)
                .map(dtoMapper::toTelemetryResponse);
    }

    @Transactional(readOnly = true)
    public Page<TelemetryResponse> getHistory(Long deviceId, Instant from, Instant to, Pageable pageable) {
        accessControlService.requireDeviceAccess(deviceId);
        Instant effectiveTo = to != null ? to : Instant.now();
        Instant effectiveFrom = from != null ? from : effectiveTo.minusSeconds(86400);
        return telemetryRepository.findByDeviceIdAndRecordedAtBetweenOrderByRecordedAtDesc(
                deviceId, effectiveFrom, effectiveTo, pageable).map(dtoMapper::toTelemetryResponse);
    }

    @Transactional(readOnly = true)
    public TelemetryStatisticsResponse getStatistics(Long deviceId, Instant from, Instant to) {
        accessControlService.requireDeviceAccess(deviceId);
        Instant effectiveTo = to != null ? to : Instant.now();
        Instant effectiveFrom = from != null ? from : effectiveTo.minusSeconds(86400);

        List<Object[]> rows = telemetryRepository.computeStatistics(deviceId, effectiveFrom, effectiveTo);
        if (rows.isEmpty()) {
            return new TelemetryStatisticsResponse(deviceId, effectiveFrom, effectiveTo, 0,
                    emptyMetric(), emptyMetric(), emptyMetric(), emptyMetric(), emptyMetric(), emptyMetric(), 0);
        }
        Object[] r = rows.get(0);
        long count = ((Number) r[0]).longValue();
        return new TelemetryStatisticsResponse(
                deviceId,
                effectiveFrom,
                effectiveTo,
                count,
                metric(r[1], r[2], r[3]),
                metric(r[4], r[5], r[6]),
                metric(r[7], r[8], r[9]),
                metric(r[10], r[11], r[12]),
                metric(r[13], r[14], r[15]),
                metric(r[16], r[17], r[18]),
                r[19] != null ? ((Number) r[19]).intValue() : 0
        );
    }

    @Transactional(readOnly = true)
    public byte[] exportCsv(Long deviceId, Instant from, Instant to) {
        accessControlService.requireDeviceAccess(deviceId);
        Instant effectiveTo = to != null ? to : Instant.now();
        Instant effectiveFrom = from != null ? from : effectiveTo.minusSeconds(86400);

        List<Telemetry> rows = telemetryRepository.findByDeviceIdAndRecordedAtBetweenOrderByRecordedAtAsc(
                deviceId, effectiveFrom, effectiveTo);

        StringBuilder sb = new StringBuilder();
        sb.append("recordedAt,deviceCode,temperature,humidity,soilA,soilB,lightLevel,waterLevel,waterDistance,pump,valveA,valveB,fan,lamp,mist,autoMode,alarmActive,waterLocked,pumpTimeout,dhtValid,waterValid,pumpRuntime,wifiRSSI\n");
        for (Telemetry t : rows) {
            sb.append(t.getRecordedAt()).append(',')
              .append(t.getDevice().getDeviceCode()).append(',')
              .append(val(t.getTemperature())).append(',')
              .append(val(t.getHumidity())).append(',')
              .append(val(t.getSoilA())).append(',')
              .append(val(t.getSoilB())).append(',')
              .append(val(t.getLightLevel())).append(',')
              .append(val(t.getWaterLevel())).append(',')
              .append(val(t.getWaterDistance())).append(',')
              .append(t.isPumpState()).append(',')
              .append(t.isValveAState()).append(',')
              .append(t.isValveBState()).append(',')
              .append(t.isFanState()).append(',')
              .append(t.isLampState()).append(',')
              .append(t.isMistState()).append(',')
              .append(t.isAutoMode()).append(',')
              .append(t.isAlarmActive()).append(',')
              .append(t.isWaterLocked()).append(',')
              .append(t.isPumpTimeout()).append(',')
              .append(t.isDhtValid()).append(',')
              .append(t.isWaterValid()).append(',')
              .append(t.getPumpRuntime()).append(',')
              .append(val(t.getWifiRssi())).append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String val(Object o) {
        return o == null ? "" : o.toString();
    }

    private TelemetryStatisticsResponse.MetricStats emptyMetric() {
        return new TelemetryStatisticsResponse.MetricStats(null, null, null);
    }

    private TelemetryStatisticsResponse.MetricStats metric(Object min, Object max, Object avg) {
        return new TelemetryStatisticsResponse.MetricStats(
                min != null ? round2(((Number) min).doubleValue()) : null,
                max != null ? round2(((Number) max).doubleValue()) : null,
                avg != null ? round2(((Number) avg).doubleValue()) : null
        );
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private Double extractDoubleInRange(JsonNode node, String field, double min, double max) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull() || !val.isNumber()) return null;
        double d = val.asDouble();
        if (Double.isNaN(d) || Double.isInfinite(d) || d < min || d > max) return null;
        return d;
    }

    private Integer extractIntInRange(JsonNode node, String field, int min, int max) {
        JsonNode val = node.get(field);
        if (val == null || val.isNull() || !val.isNumber()) return null;
        int i = val.asInt();
        if (i < min || i > max) return null;
        return i;
    }
}
