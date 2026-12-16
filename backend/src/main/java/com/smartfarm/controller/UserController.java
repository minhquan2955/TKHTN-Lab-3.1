package com.smartfarm.controller;

import com.smartfarm.dto.CreateUserRequest;
import com.smartfarm.dto.UpdateUserRequest;
import com.smartfarm.dto.UserResponse;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.service.UserService;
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
@RequestMapping("/api/v1/users")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "User Management", description = "Quản lý tài khoản và phân quyền (Chỉ ADMIN)")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    @Operation(summary = "Danh sách tất cả người dùng")
    public ResponseEntity<List<UserResponse>> list() {
        return ResponseEntity.ok(userService.listAll());
    }

    @PostMapping
    @Operation(summary = "Tạo người dùng mới")
    public ResponseEntity<UserResponse> create(
            @Valid @RequestBody CreateUserRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(userService.create(request, actor, http.getRemoteAddr()));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Cập nhật thông tin, trạng thái và quyền người dùng")
    public ResponseEntity<UserResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest request,
            @AuthenticationPrincipal UserPrincipal actor,
            HttpServletRequest http) {
        return ResponseEntity.ok(userService.update(id, request, actor, http.getRemoteAddr()));
    }
}
