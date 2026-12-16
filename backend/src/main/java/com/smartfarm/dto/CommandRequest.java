package com.smartfarm.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CommandRequest(
        @NotBlank(message = "Method không được để trống")
        String method,
        @NotNull(message = "Params không được để trống")
        Object params
) {}
