package com.smartfarm.dto;

import java.util.List;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresInMs,
        UserDto user
) {
    public record UserDto(
            Long id,
            String username,
            String email,
            String fullName,
            boolean enabled,
            List<String> roles
    ) {}
}
