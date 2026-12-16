package com.smartfarm.controller;

import com.smartfarm.dto.FarmConfigResponse;
import com.smartfarm.dto.FarmRequest;
import com.smartfarm.dto.FarmResponse;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.service.FarmConfigService;
import com.smartfarm.service.FarmService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/farms")
@Tag(name = "Farm Management", description = "Quản lý nông trại và cấu hình ngưỡng tự động")
public class FarmController {
    private final FarmService farmService;
    private final FarmConfigService farmConfigService;

    public FarmController(FarmService farmService, FarmConfigService farmConfigService) {
        this.farmService = farmService;
        this.farmConfigService = farmConfigService;
    }

    @GetMapping
    @Operation(summary = "Danh sách nông trại được phép truy cập")
    public ResponseEntity<List<FarmResponse>> list() {
        return ResponseEntity.ok(farmService.listAccessible());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Chi tiết nông trại")
    public ResponseEntity<FarmResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(farmService.getById(id));
    }

    @GetMapping("/{id}/config")
    @Operation(summary = "Lấy cấu hình ngưỡng điều khiển tự động của nông trại")
    public ResponseEntity<FarmConfigResponse> getConfig(@PathVariable Long id) {
        return ResponseEntity.ok(farmConfigService.getByFarmId(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Tạo nông trại mới (ADMIN)")
    public ResponseEntity<FarmResponse> create(
            @Valid @RequestBody FarmRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(farmService.create(request, actor, http.getRemoteAddr()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Cập nhật nông trại (ADMIN)")
    public ResponseEntity<FarmResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody FarmRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.ok(farmService.update(id, request, actor, http.getRemoteAddr()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Xóa nông trại (ADMIN)")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        farmService.delete(id, actor, http.getRemoteAddr());
        return ResponseEntity.noContent().build();
    }
}
