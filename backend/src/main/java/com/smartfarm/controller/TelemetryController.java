package com.smartfarm.controller;

import com.smartfarm.dto.TelemetryResponse;
import com.smartfarm.dto.TelemetryStatisticsResponse;
import com.smartfarm.service.TelemetryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/devices/{id}/telemetry")
@Tag(name = "Telemetry", description = "Truy vấn dữ liệu cảm biến realtime, lịch sử, thống kê và xuất CSV")
public class TelemetryController {
    private final TelemetryService telemetryService;

    public TelemetryController(TelemetryService telemetryService) {
        this.telemetryService = telemetryService;
    }

    @GetMapping("/latest")
    @Operation(summary = "Lấy bản ghi telemetry mới nhất của thiết bị")
    public ResponseEntity<TelemetryResponse> latest(@PathVariable Long id) {
        return telemetryService.getLatest(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/history")
    @Operation(summary = "Truy vấn lịch sử telemetry theo khoảng thời gian và phân trang")
    public ResponseEntity<Page<TelemetryResponse>> history(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(telemetryService.getHistory(id, from, to, PageRequest.of(page, Math.min(size, 500))));
    }

    @GetMapping("/statistics")
    @Operation(summary = "Thống kê Min / Max / Average theo khoảng thời gian")
    public ResponseEntity<TelemetryStatisticsResponse> statistics(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        return ResponseEntity.ok(telemetryService.getStatistics(id, from, to));
    }

    @GetMapping("/export")
    @Operation(summary = "Xuất dữ liệu telemetry ra file CSV")
    public ResponseEntity<byte[]> exportCsv(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        byte[] csv = telemetryService.exportCsv(id, from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=telemetry-device-" + id + ".csv")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }
}
