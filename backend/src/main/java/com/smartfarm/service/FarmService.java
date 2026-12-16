package com.smartfarm.service;

import com.smartfarm.dto.FarmRequest;
import com.smartfarm.dto.FarmResponse;
import com.smartfarm.entity.Farm;
import com.smartfarm.entity.FarmConfig;
import com.smartfarm.entity.User;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.repository.FarmConfigRepository;
import com.smartfarm.repository.FarmRepository;
import com.smartfarm.repository.UserRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FarmService {
    private final FarmRepository farmRepository;
    private final FarmConfigRepository farmConfigRepository;
    private final DeviceRepository deviceRepository;
    private final UserRepository userRepository;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;

    public FarmService(
            FarmRepository farmRepository,
            FarmConfigRepository farmConfigRepository,
            DeviceRepository deviceRepository,
            UserRepository userRepository,
            AccessControlService accessControlService,
            AuditLogService auditLogService,
            DtoMapper dtoMapper) {
        this.farmRepository = farmRepository;
        this.farmConfigRepository = farmConfigRepository;
        this.deviceRepository = deviceRepository;
        this.userRepository = userRepository;
        this.accessControlService = accessControlService;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<FarmResponse> listAccessible() {
        UserPrincipal user = accessControlService.currentUser();
        return accessControlService.accessibleFarms(user).stream()
                .map(f -> dtoMapper.toFarmResponse(f, deviceRepository.findByFarmId(f.getId()).size()))
                .toList();
    }

    @Transactional(readOnly = true)
    public FarmResponse getById(Long id) {
        Farm farm = accessControlService.requireFarmAccess(id);
        return dtoMapper.toFarmResponse(farm, deviceRepository.findByFarmId(farm.getId()).size());
    }

    @Transactional
    public FarmResponse create(FarmRequest request, UserPrincipal actor, String ip) {
        User owner = userRepository.findById(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        Farm farm = new Farm();
        farm.setName(request.name().trim());
        farm.setDescription(request.description());
        farm.setLocation(request.location());
        farm.setOwner(owner);
        Farm saved = farmRepository.save(farm);

        FarmConfig config = new FarmConfig();
        config.setFarm(saved);
        farmConfigRepository.save(config);

        auditLogService.record(actor.getId(), actor.getUsername(), "FARM_CREATED", "FARM",
                String.valueOf(saved.getId()), "Tạo nông trại " + saved.getName(), ip);

        return dtoMapper.toFarmResponse(saved, 0);
    }

    @Transactional
    public FarmResponse update(Long id, FarmRequest request, UserPrincipal actor, String ip) {
        Farm farm = farmRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nông trại ID=" + id));
        farm.setName(request.name().trim());
        farm.setDescription(request.description());
        farm.setLocation(request.location());
        Farm saved = farmRepository.save(farm);

        auditLogService.record(actor.getId(), actor.getUsername(), "FARM_UPDATED", "FARM",
                String.valueOf(saved.getId()), "Cập nhật nông trại " + saved.getName(), ip);

        return dtoMapper.toFarmResponse(saved, deviceRepository.findByFarmId(saved.getId()).size());
    }

    @Transactional
    public void delete(Long id, UserPrincipal actor, String ip) {
        Farm farm = farmRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nông trại ID=" + id));
        farmRepository.delete(farm);
        auditLogService.record(actor.getId(), actor.getUsername(), "FARM_DELETED", "FARM",
                String.valueOf(id), "Xóa nông trại " + farm.getName(), ip);
    }
}
