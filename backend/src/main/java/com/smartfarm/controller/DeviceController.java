package com.smartfarm.controller;

import com.smartfarm.dto.DeviceEventResponse;
import com.smartfarm.dto.DeviceRequest;
import com.smartfarm.dto.DeviceResponse;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.service.DeviceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/devices")
@Tag(name = "Device Management", description = "Quản lý thiết bị ESP32 và trạng thái kết nối")
public class DeviceController {
    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping
    @Operation(summary = "Danh sách thiết bị được phép truy cập")
    public ResponseEntity<List<DeviceResponse>> list() {
        return ResponseEntity.ok(deviceService.listAccessible());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Thông tin chi tiết thiết bị và trạng thái chấp hành mới nhất")
    public ResponseEntity<DeviceResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(deviceService.getById(id));
    }

    @GetMapping("/{id}/status")
    @Operation(summary = "Trạng thái Online/Offline và Last Seen của thiết bị")
    public ResponseEntity<Map<String, Object>> getStatus(@PathVariable Long id) {
        DeviceResponse d = deviceService.getById(id);
        return ResponseEntity.ok(Map.of(
                "deviceId", d.id(),
                "deviceCode", d.deviceCode(),
                "status", d.status(),
                "lastSeenAt", d.lastSeenAt() != null ? d.lastSeenAt() : "",
                "actuatorState", d.actuatorState() != null ? d.actuatorState() : Map.of()
        ));
    }

    @GetMapping("/{id}/events")
    @Operation(summary = "Lịch sử sự kiện Online/Offline của thiết bị")
    public ResponseEntity<Page<DeviceEventResponse>> getEvents(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(deviceService.getEvents(id, PageRequest.of(page, Math.min(size, 100))));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Đăng ký thiết bị mới (ADMIN)")
    public ResponseEntity<DeviceResponse> create(
            @Valid @RequestBody DeviceRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(deviceService.create(request, actor, http.getRemoteAddr()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Cập nhật thông tin thiết bị (ADMIN)")
    public ResponseEntity<DeviceResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody DeviceRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.ok(deviceService.update(id, request, actor, http.getRemoteAddr()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Xóa thiết bị (ADMIN)")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        deviceService.delete(id, actor, http.getRemoteAddr());
        return ResponseEntity.noContent().build();
    }
}
