package com.smartfarm.repository;

import com.smartfarm.entity.Telemetry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface TelemetryRepository extends JpaRepository<Telemetry, Long> {
    Optional<Telemetry> findTopByDeviceIdOrderByRecordedAtDescIdDesc(Long deviceId);

    Page<Telemetry> findByDeviceIdAndRecordedAtBetweenOrderByRecordedAtDesc(
            Long deviceId, Instant from, Instant to, Pageable pageable);

    List<Telemetry> findByDeviceIdAndRecordedAtBetweenOrderByRecordedAtAsc(
            Long deviceId, Instant from, Instant to);

    interface IrrigationSample {
        long getId();
        Instant getRecordedAt();
        boolean getPump();
        boolean getValveA();
        boolean getValveB();
        boolean getAutoMode();
        boolean getWaterLocked();
        boolean getWaterValid();
        boolean getPumpTimeout();
        int getPumpRuntime();
    }

    @Query("""
            SELECT t.id AS id, t.recordedAt AS recordedAt, t.pumpState AS pump,
                   t.valveAState AS valveA, t.valveBState AS valveB, t.autoMode AS autoMode,
                   t.waterLocked AS waterLocked, t.waterValid AS waterValid,
                   t.pumpTimeout AS pumpTimeout, t.pumpRuntime AS pumpRuntime
            FROM Telemetry t WHERE t.device.id = :deviceId AND t.recordedAt BETWEEN :from AND :to
            ORDER BY t.recordedAt, t.id
            """)
    List<IrrigationSample> findIrrigationSamples(@Param("deviceId") Long deviceId,
                                                 @Param("from") Instant from,
                                                 @Param("to") Instant to);

    @Query("SELECT COUNT(t), " +
           "MIN(t.temperature), MAX(t.temperature), AVG(t.temperature), " +
           "MIN(t.humidity), MAX(t.humidity), AVG(t.humidity), " +
           "MIN(t.soilA), MAX(t.soilA), AVG(t.soilA), " +
           "MIN(t.soilB), MAX(t.soilB), AVG(t.soilB), " +
           "MIN(t.lightLevel), MAX(t.lightLevel), AVG(t.lightLevel), " +
           "MIN(t.waterLevel), MAX(t.waterLevel), AVG(t.waterLevel), " +
           "MAX(t.pumpRuntime) " +
           "FROM Telemetry t WHERE t.device.id = :deviceId AND t.recordedAt BETWEEN :from AND :to")
    List<Object[]> computeStatistics(@Param("deviceId") Long deviceId,
                                     @Param("from") Instant from,
                                     @Param("to") Instant to);
}
