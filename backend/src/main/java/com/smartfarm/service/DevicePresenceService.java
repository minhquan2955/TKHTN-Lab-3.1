package com.smartfarm.service;

import com.smartfarm.entity.ActuatorState;
import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.entity.Device;
import com.smartfarm.entity.DeviceEvent;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.event.RealtimeEventPublisher;
import com.smartfarm.repository.ActuatorStateRepository;
import com.smartfarm.repository.DeviceEventRepository;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.util.DtoMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class DevicePresenceService {
    private static final Logger log = LoggerFactory.getLogger(DevicePresenceService.class);

    private final DeviceRepository deviceRepository;
    private final ActuatorStateRepository actuatorStateRepository;
    private final DeviceEventRepository deviceEventRepository;
    private final AlarmService alarmService;
    private final RealtimeEventPublisher eventPublisher;
    private final DtoMapper dtoMapper;
    private final int offlineTimeoutSeconds;

    public DevicePresenceService(
            DeviceRepository deviceRepository,
            ActuatorStateRepository actuatorStateRepository,
            DeviceEventRepository deviceEventRepository,
            AlarmService alarmService,
            RealtimeEventPublisher eventPublisher,
            DtoMapper dtoMapper,
            @Value("${app.telemetry.offline-timeout-seconds:15}") int offlineTimeoutSeconds) {
        this.deviceRepository = deviceRepository;
        this.actuatorStateRepository = actuatorStateRepository;
        this.deviceEventRepository = deviceEventRepository;
        this.alarmService = alarmService;
        this.eventPublisher = eventPublisher;
        this.dtoMapper = dtoMapper;
        this.offlineTimeoutSeconds = offlineTimeoutSeconds;
    }

    @Transactional
    public void handleStatusMessage(String deviceCode, boolean online, String firmwareVersion, String reason) {
        deviceRepository.findByDeviceCode(deviceCode).ifPresent(device -> {
            DeviceStatus targetStatus = online ? DeviceStatus.ONLINE : DeviceStatus.OFFLINE;
            boolean changed = device.getStatus() != targetStatus;
            device.setStatus(targetStatus);
            if (online) {
                device.setLastSeenAt(Instant.now());
            }
            if (firmwareVersion != null && !firmwareVersion.isBlank()) {
                device.setFirmwareVersion(firmwareVersion);
            }
            deviceRepository.save(device);

            if (changed) {
                DeviceEvent event = new DeviceEvent();
                event.setDevice(device);
                event.setEventType(online ? "DEVICE_ONLINE" : "DEVICE_OFFLINE");
                event.setDetails(online ? "Thiết bị kết nối HiveMQ" : "Thiết bị mất kết nối (" + reason + ")");
                deviceEventRepository.save(event);

                if (online) {
                    alarmService.resolveOpen(device, "DEVICE_OFFLINE");
                } else {
                    alarmService.raiseOrKeepOpen(device, "DEVICE_OFFLINE", AlarmSeverity.HIGH,
                            "ESP32 mất kết nối MQTT (" + reason + ")");
                }

                ActuatorState state = actuatorStateRepository.findById(device.getId()).orElse(null);
                eventPublisher.publishDeviceStatus(device.getId(), dtoMapper.toDeviceResponse(device, state));
            }
        });
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void detectOfflineDevices() {
        Instant cutoff = Instant.now().minusSeconds(offlineTimeoutSeconds);
        List<Device> stale = deviceRepository.findStaleOnlineDevices(DeviceStatus.ONLINE, cutoff);
        for (Device device : stale) {
            device.setStatus(DeviceStatus.OFFLINE);
            deviceRepository.save(device);

            DeviceEvent event = new DeviceEvent();
            event.setDevice(device);
            event.setEventType("DEVICE_OFFLINE");
            event.setDetails("Không nhận được telemetry quá " + offlineTimeoutSeconds + " giây");
            deviceEventRepository.save(event);

            alarmService.raiseOrKeepOpen(device, "DEVICE_OFFLINE", AlarmSeverity.HIGH,
                    "Thiết bị ESP32 mất kết nối quá " + offlineTimeoutSeconds + " giây");

            ActuatorState state = actuatorStateRepository.findById(device.getId()).orElse(null);
            eventPublisher.publishDeviceStatus(device.getId(), dtoMapper.toDeviceResponse(device, state));
            log.warn("Thiết bị {} chuyển sang OFFLINE do quá hạn {}s", device.getDeviceCode(), offlineTimeoutSeconds);
        }
    }

    public int getOfflineTimeoutSeconds() {
        return offlineTimeoutSeconds;
    }
}
