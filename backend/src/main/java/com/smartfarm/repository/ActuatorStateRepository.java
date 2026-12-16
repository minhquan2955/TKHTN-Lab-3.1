package com.smartfarm.repository;

import com.smartfarm.entity.ActuatorState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActuatorStateRepository extends JpaRepository<ActuatorState, Long> {
    List<ActuatorState> findByDeviceIdIn(List<Long> deviceIds);
}
