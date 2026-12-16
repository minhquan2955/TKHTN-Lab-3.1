package com.smartfarm.repository;

import com.smartfarm.entity.DeviceEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeviceEventRepository extends JpaRepository<DeviceEvent, Long> {
    Page<DeviceEvent> findByDeviceIdOrderByCreatedAtDesc(Long deviceId, Pageable pageable);
}
