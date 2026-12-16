package com.smartfarm.service;

import com.smartfarm.dto.*;
import com.smartfarm.entity.AlarmStatus;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.mqtt.MqttConnectionManager;
import com.smartfarm.mqtt.MqttProperties;
import com.smartfarm.repository.AlarmRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.UserPrincipal;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class DashboardService {
    private final FarmService farmService;
    private final DeviceService deviceService;
    private final AlarmService alarmService;
    private final CommandService commandService;
    private final AlarmRepository alarmRepository;
    private final AccessControlService accessControlService;
    private final MqttConnectionManager mqttConnectionManager;
    private final MqttProperties mqttProperties;
    private final DevicePresenceService presenceService;

    public DashboardService(
            FarmService farmService,
            DeviceService deviceService,
            AlarmService alarmService,
            CommandService commandService,
            AlarmRepository alarmRepository,
            AccessControlService accessControlService,
            MqttConnectionManager mqttConnectionManager,
            MqttProperties mqttProperties,
            DevicePresenceService presenceService) {
        this.farmService = farmService;
        this.deviceService = deviceService;
        this.alarmService = alarmService;
        this.commandService = commandService;
        this.alarmRepository = alarmRepository;
        this.accessControlService = accessControlService;
        this.mqttConnectionManager = mqttConnectionManager;
        this.mqttProperties = mqttProperties;
        this.presenceService = presenceService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary() {
        UserPrincipal user = accessControlService.currentUser();
        List<FarmResponse> farms = farmService.listAccessible();
        List<DeviceResponse> devices = deviceService.listAccessible();

        long onlineCount = devices.stream().filter(d -> d.status() == DeviceStatus.ONLINE).count();
        long offlineCount = devices.size() - onlineCount;

        List<Long> deviceIds = devices.stream().map(DeviceResponse::id).toList();
        long activeAlarms = deviceIds.isEmpty() ? 0 : alarmRepository.countByDeviceIdInAndStatus(deviceIds, AlarmStatus.ACTIVE);

        List<AlarmResponse> latestAlarms = alarmService.listAlarms(null, null, PageRequest.of(0, 5)).getContent();
        List<CommandResponse> recentCommands = commandService.listAllAccessibleCommands(PageRequest.of(0, 8)).getContent();

        return new DashboardSummaryResponse(
                farms.size(),
                devices.size(),
                onlineCount,
                offlineCount,
                activeAlarms,
                mqttConnectionManager.isConnected(),
                mqttProperties.getBrokerUrl(),
                mqttProperties.getNamespace(),
                presenceService.getOfflineTimeoutSeconds(),
                Instant.now(),
                devices,
                latestAlarms,
                recentCommands
        );
    }
}
