package com.smartfarm.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DeviceRequest(
        @NotNull Long farmId,
        @NotBlank @Size(max = 64)
        @Pattern(regexp = "^[A-Za-z0-9_-]+$", message = "Mã thiết bị chỉ gồm chữ, số, dấu gạch ngang và gạch dưới")
        String deviceCode,
        @NotBlank @Size(max = 120) String deviceName,
        @Size(max = 64) String deviceType,
        @Size(max = 64) String firmwareVersion
) {}
