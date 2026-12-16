package com.smartfarm.repository;

import com.smartfarm.entity.Farm;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FarmRepository extends JpaRepository<Farm, Long> {
    @Query("SELECT DISTINCT f FROM Farm f LEFT JOIN f.members m WHERE f.owner.id = :userId OR m.id = :userId")
    List<Farm> findAccessibleFarms(@Param("userId") Long userId);

    @Query("SELECT CASE WHEN COUNT(f) > 0 THEN true ELSE false END FROM Farm f LEFT JOIN f.members m " +
           "WHERE f.id = :farmId AND (f.owner.id = :userId OR m.id = :userId)")
    boolean hasAccess(@Param("farmId") Long farmId, @Param("userId") Long userId);
}
