package com.smartfarm.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UpdateUserRequest(
        @Email @Size(max = 150) String email,
        @Size(max = 120) String fullName,
        Boolean enabled,
        List<String> roles,
        List<Long> farmIds
) {}
