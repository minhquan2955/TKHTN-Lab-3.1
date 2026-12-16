package com.smartfarm.controller;

import com.smartfarm.dto.CommandRequest;
import com.smartfarm.dto.CommandResponse;
import com.smartfarm.service.CommandService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Device Control (RPC)", description = "Gửi lệnh điều khiển từ xa qua HiveMQ MQTT và theo dõi trạng thái RPC")
public class CommandController {
    private final CommandService commandService;

    public CommandController(CommandService commandService) {
        this.commandService = commandService;
    }

    @PostMapping("/devices/{id}/commands")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR')")
    @Operation(summary = "Gửi lệnh RPC điều khiển thiết bị (ADMIN/OPERATOR)")
    public ResponseEntity<CommandResponse> sendCommand(
            @PathVariable Long id,
            @Valid @RequestBody CommandRequest request,
            HttpServletRequest http) {
        return ResponseEntity.accepted().body(commandService.sendCommand(id, request, http.getRemoteAddr()));
    }

    @GetMapping("/devices/{id}/commands")
    @Operation(summary = "Lịch sử lệnh RPC của một thiết bị")
    public ResponseEntity<Page<CommandResponse>> listByDevice(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(commandService.listDeviceCommands(id, PageRequest.of(page, Math.min(size, 100))));
    }

    @GetMapping("/commands")
    @Operation(summary = "Lịch sử lệnh RPC của tất cả thiết bị được cấp quyền")
    public ResponseEntity<Page<CommandResponse>> listAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(commandService.listAllAccessibleCommands(PageRequest.of(page, Math.min(size, 100))));
    }

    @GetMapping("/commands/{requestId}")
    @Operation(summary = "Tra cứu kết quả lệnh RPC theo requestId")
    public ResponseEntity<CommandResponse> getByRequestId(@PathVariable String requestId) {
        return ResponseEntity.ok(commandService.getByRequestId(requestId));
    }
}
