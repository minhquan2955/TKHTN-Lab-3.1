package com.smartfarm.service;

import com.smartfarm.dto.AlarmResponse;
import com.smartfarm.entity.Alarm;
import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.entity.AlarmStatus;
import com.smartfarm.entity.Device;
import com.smartfarm.event.RealtimeEventPublisher;
import com.smartfarm.exception.ForbiddenException;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.AlarmRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class AlarmService {
    private static final List<AlarmStatus> OPEN_STATUSES = List.of(AlarmStatus.ACTIVE, AlarmStatus.ACKNOWLEDGED);

    private final AlarmRepository alarmRepository;
    private final AccessControlService accessControlService;
    private final RealtimeEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;

    public AlarmService(
            AlarmRepository alarmRepository,
            AccessControlService accessControlService,
            RealtimeEventPublisher eventPublisher,
            AuditLogService auditLogService,
            DtoMapper dtoMapper) {
        this.alarmRepository = alarmRepository;
        this.accessControlService = accessControlService;
        this.eventPublisher = eventPublisher;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public Alarm raiseOrKeepOpen(Device device, String alarmType, AlarmSeverity severity, String message) {
        var existing = alarmRepository.findFirstByDeviceIdAndAlarmTypeAndStatusInOrderByCreatedAtDesc(
                device.getId(), alarmType, OPEN_STATUSES);
        if (existing.isPresent()) {
            return existing.get();
        }
        Alarm alarm = new Alarm();
        alarm.setDevice(device);
        alarm.setAlarmType(alarmType);
        alarm.setSeverity(severity);
        alarm.setMessage(message);
        alarm.setStatus(AlarmStatus.ACTIVE);
        Alarm saved = alarmRepository.save(alarm);
        eventPublisher.publishAlarm(device.getId(), dtoMapper.toAlarmResponse(saved));
        return saved;
    }

    @Transactional
    public void resolveOpen(Device device, String alarmType) {
        alarmRepository.findFirstByDeviceIdAndAlarmTypeAndStatusInOrderByCreatedAtDesc(
                device.getId(), alarmType, OPEN_STATUSES).ifPresent(alarm -> {
            alarm.setStatus(AlarmStatus.RESOLVED);
            alarm.setResolvedAt(Instant.now());
            Alarm saved = alarmRepository.save(alarm);
            eventPublisher.publishAlarm(device.getId(), dtoMapper.toAlarmResponse(saved));
        });
    }

    @Transactional(readOnly = true)
    public Page<AlarmResponse> listAlarms(AlarmStatus status, AlarmSeverity severity, Pageable pageable) {
        UserPrincipal user = accessControlService.currentUser();
        List<Long> deviceIds = accessControlService.accessibleDevices(user).stream()
                .map(Device::getId).toList();
        if (deviceIds.isEmpty()) {
            return Page.empty(pageable);
        }
        return alarmRepository.searchAlarms(deviceIds, status, severity, pageable)
                .map(dtoMapper::toAlarmResponse);
    }

    @Transactional
    public AlarmResponse acknowledge(Long alarmId, String ip) {
        UserPrincipal actor = accessControlService.currentUser();
        if (!actor.isOperatorOrAdmin()) {
            throw new ForbiddenException("Tài khoản VIEWER không có quyền xác nhận cảnh báo");
        }
        Alarm alarm = alarmRepository.findById(alarmId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy cảnh báo ID=" + alarmId));
        accessControlService.requireDeviceAccess(alarm.getDevice().getId());

        if (alarm.getStatus() == AlarmStatus.ACTIVE) {
            alarm.setStatus(AlarmStatus.ACKNOWLEDGED);
            alarm.setAcknowledgedBy(actor.getId());
            alarm.setAcknowledgedAt(Instant.now());
            alarm = alarmRepository.save(alarm);
            eventPublisher.publishAlarm(alarm.getDevice().getId(), dtoMapper.toAlarmResponse(alarm));
            auditLogService.record(actor.getId(), actor.getUsername(), "ALARM_ACKNOWLEDGED", "ALARM",
                    String.valueOf(alarm.getId()), "Xác nhận cảnh báo trên Web: " + alarm.getAlarmType(), ip);
        }
        return dtoMapper.toAlarmResponse(alarm);
    }
}
