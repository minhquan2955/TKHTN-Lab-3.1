package com.smartfarm.repository;

import com.smartfarm.entity.Device;
import com.smartfarm.entity.DeviceStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface DeviceRepository extends JpaRepository<Device, Long> {
    Optional<Device> findByDeviceCode(String deviceCode);
    boolean existsByDeviceCode(String deviceCode);
    List<Device> findByFarmId(Long farmId);

    @Query("SELECT d FROM Device d JOIN d.farm f LEFT JOIN f.members m WHERE f.owner.id = :userId OR m.id = :userId")
    List<Device> findAccessibleDevices(@Param("userId") Long userId);

    @Query("SELECT d FROM Device d WHERE d.status = :status AND (d.lastSeenAt IS NULL OR d.lastSeenAt < :cutoff)")
    List<Device> findStaleOnlineDevices(@Param("status") DeviceStatus status, @Param("cutoff") Instant cutoff);

    long countByStatus(DeviceStatus status);
}
