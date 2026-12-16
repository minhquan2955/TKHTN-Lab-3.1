package com.smartfarm.service;

import com.smartfarm.dto.AuditLogResponse;
import com.smartfarm.entity.AuditLog;
import com.smartfarm.repository.AuditLogRepository;
import com.smartfarm.util.DtoMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {
    private final AuditLogRepository auditLogRepository;
    private final DtoMapper dtoMapper;

    public AuditLogService(AuditLogRepository auditLogRepository, DtoMapper dtoMapper) {
        this.auditLogRepository = auditLogRepository;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public void record(Long userId, String username, String action, String resourceType,
                       String resourceId, String details, String ipAddress) {
        AuditLog logEntry = new AuditLog();
        logEntry.setUserId(userId);
        logEntry.setUsername(username);
        logEntry.setAction(action);
        logEntry.setResourceType(resourceType);
        logEntry.setResourceId(resourceId);
        logEntry.setDetails(details);
        logEntry.setIpAddress(ipAddress);
        auditLogRepository.save(logEntry);
    }

    @Transactional(readOnly = true)
    public Page<AuditLogResponse> listAll(Pageable pageable) {
        return auditLogRepository.findAllByOrderByCreatedAtDesc(pageable)
                .map(dtoMapper::toAuditLogResponse);
    }
}
