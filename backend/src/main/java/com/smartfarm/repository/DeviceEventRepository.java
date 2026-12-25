package com.smartfarm.repository;

import com.smartfarm.entity.DeviceEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface DeviceEventRepository extends JpaRepository<DeviceEvent, Long> {
    Page<DeviceEvent> findByDeviceIdOrderByCreatedAtDesc(Long deviceId, Pageable pageable);

    @Query("""
            SELECT e.createdAt FROM DeviceEvent e
            WHERE e.device.id = :deviceId AND e.eventType = 'DEVICE_OFFLINE'
              AND e.createdAt BETWEEN :from AND :to
            """)
    List<Instant> findOfflineTimes(@Param("deviceId") Long deviceId,
                                   @Param("from") Instant from,
                                   @Param("to") Instant to);
}
