package com.smartfarm.controller;

import com.smartfarm.dto.AlarmResponse;
import com.smartfarm.entity.AlarmSeverity;
import com.smartfarm.entity.AlarmStatus;
import com.smartfarm.service.AlarmService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/alarms")
@Tag(name = "Alarms", description = "Quản lý cảnh báo hệ thống và xác nhận đã đọc trên Web")
public class AlarmController {
    private final AlarmService alarmService;

    public AlarmController(AlarmService alarmService) {
        this.alarmService = alarmService;
    }

    @GetMapping
    @Operation(summary = "Danh sách cảnh báo (lọc theo trạng thái và mức độ)")
    public ResponseEntity<Page<AlarmResponse>> list(
            @RequestParam(required = false) AlarmStatus status,
            @RequestParam(required = false) AlarmSeverity severity,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(alarmService.listAlarms(status, severity, PageRequest.of(page, Math.min(size, 100))));
    }

    @PostMapping("/{id}/acknowledge")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    @Operation(summary = "Xác nhận đã đọc cảnh báo trên Web (không thay thế resetAlarm phần cứng)")
    public ResponseEntity<AlarmResponse> acknowledge(@PathVariable Long id, HttpServletRequest http) {
        return ResponseEntity.ok(alarmService.acknowledge(id, http.getRemoteAddr()));
    }
}
