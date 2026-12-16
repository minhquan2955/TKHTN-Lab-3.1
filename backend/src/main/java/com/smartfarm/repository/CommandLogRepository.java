package com.smartfarm.repository;

import com.smartfarm.entity.CommandLog;
import com.smartfarm.entity.CommandStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface CommandLogRepository extends JpaRepository<CommandLog, Long> {
    Optional<CommandLog> findByRequestId(String requestId);

    Page<CommandLog> findByDeviceIdOrderByCreatedAtDesc(Long deviceId, Pageable pageable);

    Page<CommandLog> findByDeviceIdInOrderByCreatedAtDesc(List<Long> deviceIds, Pageable pageable);

    @Query("SELECT c FROM CommandLog c WHERE c.status IN :statuses AND c.expiresAt < :now")
    List<CommandLog> findExpiredPendingCommands(@Param("statuses") List<CommandStatus> statuses,
                                                @Param("now") Instant now);
}
