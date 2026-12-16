package com.smartfarm.controller;

import com.smartfarm.dto.AuthResponse;
import com.smartfarm.dto.ChangePasswordRequest;
import com.smartfarm.dto.LoginRequest;
import com.smartfarm.dto.RefreshTokenRequest;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Đăng nhập, làm mới token, đăng xuất và đổi mật khẩu")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập bằng username và password")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        return ResponseEntity.ok(authService.login(request, resolveIp(http)));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Làm mới Access Token bằng Refresh Token Rotation")
    public ResponseEntity<AuthResponse> refresh(@Valid @RequestBody RefreshTokenRequest request, HttpServletRequest http) {
        return ResponseEntity.ok(authService.refresh(request, resolveIp(http)));
    }

    @PostMapping("/logout")
    @Operation(summary = "Đăng xuất và thu hồi Refresh Token")
    public ResponseEntity<Map<String, String>> logout(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) RefreshTokenRequest request,
            HttpServletRequest http) {
        authService.logout(principal, request != null ? request.refreshToken() : null, resolveIp(http));
        return ResponseEntity.ok(Map.of("message", "Đã đăng xuất thành công"));
    }

    @GetMapping("/me")
    @Operation(summary = "Lấy thông tin người dùng hiện tại")
    public ResponseEntity<AuthResponse.UserDto> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(new AuthResponse.UserDto(
                principal.getId(),
                principal.getUsername(),
                principal.getEmail(),
                null,
                principal.isEnabled(),
                principal.getAuthorities().stream().map(Object::toString).sorted().toList()
        ));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Đổi mật khẩu tài khoản hiện tại")
    public ResponseEntity<Map<String, String>> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest http) {
        authService.changePassword(principal, request, resolveIp(http));
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công"));
    }

    private String resolveIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        return (fwd != null && !fwd.isBlank()) ? fwd.split(",")[0].trim() : req.getRemoteAddr();
    }
}
