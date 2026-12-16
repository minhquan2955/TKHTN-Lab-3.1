package com.smartfarm.service;

import com.smartfarm.dto.CommandResponse;
import com.smartfarm.entity.CommandLog;
import com.smartfarm.entity.CommandStatus;
import com.smartfarm.event.RealtimeEventPublisher;
import com.smartfarm.repository.CommandLogRepository;
import com.smartfarm.util.DtoMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class CommandTimeoutService {
    private static final Logger log = LoggerFactory.getLogger(CommandTimeoutService.class);

    private final CommandLogRepository commandLogRepository;
    private final PendingCommandRegistry pendingRegistry;
    private final RealtimeEventPublisher eventPublisher;
    private final DtoMapper dtoMapper;

    public CommandTimeoutService(
            CommandLogRepository commandLogRepository,
            PendingCommandRegistry pendingRegistry,
            RealtimeEventPublisher eventPublisher,
            DtoMapper dtoMapper) {
        this.commandLogRepository = commandLogRepository;
        this.pendingRegistry = pendingRegistry;
        this.eventPublisher = eventPublisher;
        this.dtoMapper = dtoMapper;
    }

    @Scheduled(fixedDelay = 2000)
    @Transactional
    public void expireTimedOutCommands() {
        Instant now = Instant.now();
        List<CommandLog> expired = commandLogRepository.findExpiredPendingCommands(
                List.of(CommandStatus.PENDING, CommandStatus.SENT), now);
        for (CommandLog cmd : expired) {
            cmd.setStatus(CommandStatus.TIMEOUT);
            cmd.setErrorMessage("Thiết bị ESP32 không phản hồi trong thời gian quy định");
            cmd.setCompletedAt(now);
            CommandLog saved = commandLogRepository.save(cmd);
            CommandResponse dto = dtoMapper.toCommandResponse(saved);
            pendingRegistry.complete(saved.getRequestId(), dto);
            eventPublisher.publishCommandUpdate(saved.getDevice().getId(), dto);
            log.warn("RPC command timeout: requestId={}, device={}",
                    saved.getRequestId(), saved.getDevice().getDeviceCode());
        }
    }
}
