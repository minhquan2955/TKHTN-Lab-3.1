package com.smartfarm.util;

import com.smartfarm.dto.*;
import com.smartfarm.entity.*;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DtoMapper {

    public AuthResponse.UserDto toAuthUserDto(User user) {
        List<String> roles = user.getRoles().stream().map(Role::getName).sorted().toList();
        return new AuthResponse.UserDto(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getFullName(),
                user.isEnabled(),
                roles
        );
    }

    public UserResponse toUserResponse(User user, List<Long> farmIds) {
        List<String> roles = user.getRoles().stream().map(Role::getName).sorted().toList();
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getFullName(),
                user.isEnabled(),
                roles,
                farmIds,
                user.getCreatedAt()
        );
    }

    public FarmResponse toFarmResponse(Farm farm, long deviceCount) {
        List<Long> memberIds = farm.getMembers().stream().map(User::getId).sorted().toList();
        return new FarmResponse(
                farm.getId(),
                farm.getName(),
                farm.getDescription(),
                farm.getLocation(),
                farm.getOwner() != null ? farm.getOwner().getId() : null,
                farm.getOwner() != null ? farm.getOwner().getUsername() : null,
                deviceCount,
                memberIds,
                farm.getCreatedAt()
        );
    }

    public DeviceResponse.ActuatorStateDto toActuatorDto(ActuatorState s) {
        if (s == null) return null;
        return new DeviceResponse.ActuatorStateDto(
                s.isPumpState(),
                s.isValveAState(),
                s.isValveBState(),
                s.isFanState(),
                s.isLampState(),
                s.isMistState(),
                s.isAutoMode(),
                s.isAlarmActive(),
                s.isWaterLocked(),
                s.isPumpTimeout(),
                s.isDhtValid(),
                s.isWaterValid(),
                s.getPumpRuntime(),
                s.getTemperature(),
                s.getHumidity(),
                s.getSoilA(),
                s.getSoilB(),
                s.getLightLevel(),
                s.getWaterLevel(),
                s.getWaterDistance(),
                s.getWifiRssi(),
                s.getUpdatedAt()
        );
    }

    public DeviceResponse toDeviceResponse(Device d, ActuatorState state) {
        return new DeviceResponse(
                d.getId(),
                d.getFarm().getId(),
                d.getFarm().getName(),
                d.getDeviceCode(),
                d.getDeviceName(),
                d.getDeviceType(),
                d.getFirmwareVersion(),
                d.getStatus(),
                d.getLastSeenAt(),
                d.getCreatedAt(),
                toActuatorDto(state)
        );
    }

    public TelemetryResponse toTelemetryResponse(Telemetry t) {
        return new TelemetryResponse(
                t.getId(),
                t.getDevice().getId(),
                t.getDevice().getDeviceCode(),
                t.getTemperature(),
                t.getHumidity(),
                t.getSoilA(),
                t.getSoilB(),
                t.getLightLevel(),
                t.getWaterLevel(),
                t.getWaterDistance(),
                t.isPumpState(),
                t.isValveAState(),
                t.isValveBState(),
                t.isFanState(),
                t.isLampState(),
                t.isMistState(),
                t.isAutoMode(),
                t.isAlarmActive(),
                t.isWaterLocked(),
                t.isPumpTimeout(),
                t.isDhtValid(),
                t.isWaterValid(),
                t.getPumpRuntime(),
                t.getWifiRssi(),
                t.getSoilOn(),
                t.getSoilOff(),
                t.getTempOn(),
                t.getTempOff(),
                t.getLightOn(),
                t.getLightOff(),
                t.getRecordedAt()
        );
    }

    public CommandResponse toCommandResponse(CommandLog c) {
        return new CommandResponse(
                c.getId(),
                c.getRequestId(),
                c.getDevice().getId(),
                c.getDevice().getDeviceCode(),
                c.getMethod(),
                c.getParamsJson(),
                c.getRequestedByUsername(),
                c.getStatus(),
                c.getResponsePayload(),
                c.getErrorMessage(),
                c.getCreatedAt(),
                c.getSentAt(),
                c.getCompletedAt(),
                c.getExpiresAt()
        );
    }

    public AlarmResponse toAlarmResponse(Alarm a) {
        return new AlarmResponse(
                a.getId(),
                a.getDevice().getId(),
                a.getDevice().getDeviceCode(),
                a.getDevice().getDeviceName(),
                a.getAlarmType(),
                a.getSeverity(),
                a.getMessage(),
                a.getStatus(),
                a.getAcknowledgedBy(),
                a.getAcknowledgedAt(),
                a.getResolvedAt(),
                a.getCreatedAt(),
                a.getUpdatedAt()
        );
    }

    public FarmConfigResponse toFarmConfigResponse(FarmConfig c) {
        return new FarmConfigResponse(
                c.getId(),
                c.getFarm().getId(),
                c.getSoilOn(),
                c.getSoilOff(),
                c.getTempOn(),
                c.getTempOff(),
                c.getLightOn(),
                c.getLightOff(),
                c.getHumidityOn(),
                c.getHumidityOff(),
                c.getWaterMin(),
                c.getWaterRecover(),
                c.getMaxPumpRuntimeSec(),
                c.isAutoMode(),
                c.getUpdatedAt()
        );
    }

    public DeviceEventResponse toDeviceEventResponse(DeviceEvent e) {
        return new DeviceEventResponse(
                e.getId(),
                e.getDevice().getId(),
                e.getDevice().getDeviceCode(),
                e.getEventType(),
                e.getDetails(),
                e.getCreatedAt()
        );
    }

    public AuditLogResponse toAuditLogResponse(AuditLog a) {
        return new AuditLogResponse(
                a.getId(),
                a.getUserId(),
                a.getUsername(),
                a.getAction(),
                a.getResourceType(),
                a.getResourceId(),
                a.getDetails(),
                a.getIpAddress(),
                a.getCreatedAt()
        );
    }
}
