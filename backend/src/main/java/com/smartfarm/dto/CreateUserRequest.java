package com.smartfarm.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateUserRequest(
        @NotBlank @Size(min = 3, max = 64) String username,
        @NotBlank @Email @Size(max = 150) String email,
        @Size(max = 120) String fullName,
        @NotBlank @Size(min = 8, max = 100) String password,
        @NotEmpty List<String> roles,
        List<Long> farmIds
) {}
