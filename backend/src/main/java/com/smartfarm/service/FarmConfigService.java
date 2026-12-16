package com.smartfarm.service;

import com.smartfarm.dto.FarmConfigResponse;
import com.smartfarm.entity.FarmConfig;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.FarmConfigRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.util.DtoMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FarmConfigService {
    private final FarmConfigRepository farmConfigRepository;
    private final AccessControlService accessControlService;
    private final DtoMapper dtoMapper;

    public FarmConfigService(
            FarmConfigRepository farmConfigRepository,
            AccessControlService accessControlService,
            DtoMapper dtoMapper) {
        this.farmConfigRepository = farmConfigRepository;
        this.accessControlService = accessControlService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public FarmConfigResponse getByFarmId(Long farmId) {
        accessControlService.requireFarmAccess(farmId);
        FarmConfig config = farmConfigRepository.findByFarmId(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy cấu hình nông trại ID=" + farmId));
        return dtoMapper.toFarmConfigResponse(config);
    }
}
