package com.smartfarm.repository;

import com.smartfarm.entity.FarmConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface FarmConfigRepository extends JpaRepository<FarmConfig, Long> {
    Optional<FarmConfig> findByFarmId(Long farmId);
}
