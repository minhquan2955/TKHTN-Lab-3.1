package com.smartfarm.dto;

import java.time.Instant;
import java.util.List;

public record FarmResponse(
        Long id,
        String name,
        String description,
        String location,
        Long ownerId,
        String ownerUsername,
        long deviceCount,
        List<Long> memberIds,
        Instant createdAt
) {}
