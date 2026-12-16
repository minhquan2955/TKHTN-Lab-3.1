package com.smartfarm.dto;

import java.time.Instant;
import java.util.List;

public record UserResponse(
        Long id,
        String username,
        String email,
        String fullName,
        boolean enabled,
        List<String> roles,
        List<Long> farmIds,
        Instant createdAt
) {}
