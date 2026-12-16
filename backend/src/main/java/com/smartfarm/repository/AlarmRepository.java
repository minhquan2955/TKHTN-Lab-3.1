package com.smartfarm.repository;

import com.smartfarm.entity.Alarm;
import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.entity.AlarmStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AlarmRepository extends JpaRepository<Alarm, Long> {
    Optional<Alarm> findFirstByDeviceIdAndAlarmTypeAndStatusInOrderByCreatedAtDesc(
            Long deviceId, String alarmType, List<AlarmStatus> statuses);

    @Query("SELECT a FROM Alarm a WHERE a.device.id IN :deviceIds " +
           "AND (:status IS NULL OR a.status = :status) " +
           "AND (:severity IS NULL OR a.severity = :severity) " +
           "ORDER BY a.createdAt DESC")
    Page<Alarm> searchAlarms(@Param("deviceIds") List<Long> deviceIds,
                             @Param("status") AlarmStatus status,
                             @Param("severity") AlarmSeverity severity,
                             Pageable pageable);

    long countByDeviceIdInAndStatus(List<Long> deviceIds, AlarmStatus status);
}
