package com.smartfarm.service;

import com.smartfarm.dto.DeviceEventResponse;
import com.smartfarm.dto.DeviceRequest;
import com.smartfarm.dto.DeviceResponse;
import com.smartfarm.entity.ActuatorState;
import com.smartfarm.entity.Device;
import com.smartfarm.entity.Farm;
import com.smartfarm.exception.ConflictException;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.*;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class DeviceService {
    private final DeviceRepository deviceRepository;
    private final FarmRepository farmRepository;
    private final ActuatorStateRepository actuatorStateRepository;
    private final DeviceEventRepository deviceEventRepository;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;

    public DeviceService(
            DeviceRepository deviceRepository,
            FarmRepository farmRepository,
            ActuatorStateRepository actuatorStateRepository,
            DeviceEventRepository deviceEventRepository,
            AccessControlService accessControlService,
            AuditLogService auditLogService,
            DtoMapper dtoMapper) {
        this.deviceRepository = deviceRepository;
        this.farmRepository = farmRepository;
        this.actuatorStateRepository = actuatorStateRepository;
        this.deviceEventRepository = deviceEventRepository;
        this.accessControlService = accessControlService;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<DeviceResponse> listAccessible() {
        UserPrincipal user = accessControlService.currentUser();
        List<Device> devices = accessControlService.accessibleDevices(user);
        if (devices.isEmpty()) return List.of();

        List<Long> ids = devices.stream().map(Device::getId).toList();
        Map<Long, ActuatorState> states = actuatorStateRepository.findByDeviceIdIn(ids).stream()
                .collect(Collectors.toMap(ActuatorState::getDeviceId, Function.identity()));

        return devices.stream()
                .map(d -> dtoMapper.toDeviceResponse(d, states.get(d.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public DeviceResponse getById(Long id) {
        Device device = accessControlService.requireDeviceAccess(id);
        ActuatorState state = actuatorStateRepository.findById(id).orElse(null);
        return dtoMapper.toDeviceResponse(device, state);
    }

    @Transactional
    public DeviceResponse create(DeviceRequest request, UserPrincipal actor, String ip) {
        if (deviceRepository.existsByDeviceCode(request.deviceCode())) {
            throw new ConflictException("Mã thiết bị đã tồn tại: " + request.deviceCode());
        }
        Farm farm = farmRepository.findById(request.farmId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nông trại ID=" + request.farmId()));

        Device device = new Device();
        device.setFarm(farm);
        device.setDeviceCode(request.deviceCode().trim());
        device.setDeviceName(request.deviceName().trim());
        device.setDeviceType(request.deviceType() != null && !request.deviceType().isBlank()
                ? request.deviceType().trim() : "ESP32_SMART_FARM");
        device.setFirmwareVersion(request.firmwareVersion());
        Device saved = deviceRepository.save(device);

        ActuatorState state = new ActuatorState();
        state.setDevice(saved);
        actuatorStateRepository.save(state);

        auditLogService.record(actor.getId(), actor.getUsername(), "DEVICE_CREATED", "DEVICE",
                String.valueOf(saved.getId()), "Thêm thiết bị " + saved.getDeviceCode(), ip);

        return dtoMapper.toDeviceResponse(saved, state);
    }

    @Transactional
    public DeviceResponse update(Long id, DeviceRequest request, UserPrincipal actor, String ip) {
        Device device = deviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thiết bị ID=" + id));

        if (!device.getDeviceCode().equals(request.deviceCode())
                && deviceRepository.existsByDeviceCode(request.deviceCode())) {
            throw new ConflictException("Mã thiết bị đã tồn tại: " + request.deviceCode());
        }
        Farm farm = farmRepository.findById(request.farmId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nông trại ID=" + request.farmId()));

        device.setFarm(farm);
        device.setDeviceCode(request.deviceCode().trim());
        device.setDeviceName(request.deviceName().trim());
        if (request.deviceType() != null && !request.deviceType().isBlank()) {
            device.setDeviceType(request.deviceType().trim());
        }
        device.setFirmwareVersion(request.firmwareVersion());
        Device saved = deviceRepository.save(device);

        auditLogService.record(actor.getId(), actor.getUsername(), "DEVICE_UPDATED", "DEVICE",
                String.valueOf(saved.getId()), "Cập nhật thiết bị " + saved.getDeviceCode(), ip);

        ActuatorState state = actuatorStateRepository.findById(saved.getId()).orElse(null);
        return dtoMapper.toDeviceResponse(saved, state);
    }

    @Transactional
    public void delete(Long id, UserPrincipal actor, String ip) {
        Device device = deviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thiết bị ID=" + id));
        deviceRepository.delete(device);
        auditLogService.record(actor.getId(), actor.getUsername(), "DEVICE_DELETED", "DEVICE",
                String.valueOf(id), "Xóa thiết bị " + device.getDeviceCode(), ip);
    }

    @Transactional(readOnly = true)
    public Page<DeviceEventResponse> getEvents(Long deviceId, Pageable pageable) {
        accessControlService.requireDeviceAccess(deviceId);
        return deviceEventRepository.findByDeviceIdOrderByCreatedAtDesc(deviceId, pageable)
                .map(dtoMapper::toDeviceEventResponse);
    }
}
