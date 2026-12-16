package com.smartfarm.service;

import com.smartfarm.dto.AuthResponse;
import com.smartfarm.dto.ChangePasswordRequest;
import com.smartfarm.dto.LoginRequest;
import com.smartfarm.dto.RefreshTokenRequest;
import com.smartfarm.entity.RefreshToken;
import com.smartfarm.entity.User;
import com.smartfarm.exception.BadRequestException;
import com.smartfarm.repository.RefreshTokenRepository;
import com.smartfarm.repository.UserRepository;
import com.smartfarm.security.JwtService;
import com.smartfarm.security.LoginRateLimitService;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimitService rateLimitService;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;

    public AuthService(
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            RefreshTokenRepository refreshTokenRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            LoginRateLimitService rateLimitService,
            AuditLogService auditLogService,
            DtoMapper dtoMapper) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.rateLimitService = rateLimitService;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String clientIp) {
        String rateKey = (clientIp != null ? clientIp : "unknown") + ":" + request.username().toLowerCase();
        rateLimitService.checkAllowed(rateKey);

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.username(), request.password()));
        } catch (BadCredentialsException ex) {
            rateLimitService.recordFailure(rateKey);
            auditLogService.record(null, request.username(), "LOGIN_FAILED", "AUTH",
                    request.username(), "Sai tên đăng nhập hoặc mật khẩu", clientIp);
            throw new BadCredentialsException("Tên đăng nhập hoặc mật khẩu không đúng");
        }

        rateLimitService.reset(rateKey);
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new BadCredentialsException("Không tìm thấy tài khoản"));

        AuthResponse response = issueTokenPair(user, principal);
        auditLogService.record(user.getId(), user.getUsername(), "LOGIN_SUCCESS", "AUTH",
                String.valueOf(user.getId()), "Đăng nhập thành công", clientIp);
        return response;
    }

    @Transactional
    public AuthResponse refresh(RefreshTokenRequest request, String clientIp) {
        String hash = jwtService.hashToken(request.refreshToken());
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadCredentialsException("Refresh token không hợp lệ"));

        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            refreshTokenRepository.revokeAllByUserId(stored.getUser().getId());
            throw new BadCredentialsException("Refresh token đã hết hạn hoặc bị thu hồi");
        }

        User user = stored.getUser();
        if (!user.isEnabled()) {
            throw new BadCredentialsException("Tài khoản đã bị vô hiệu hóa");
        }

        // Refresh Token Rotation: revoke old token before issuing a new pair
        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        UserPrincipal principal = new UserPrincipal(user);
        AuthResponse response = issueTokenPair(user, principal);
        auditLogService.record(user.getId(), user.getUsername(), "TOKEN_REFRESH", "AUTH",
                String.valueOf(user.getId()), "Làm mới phiên đăng nhập", clientIp);
        return response;
    }

    @Transactional
    public void logout(UserPrincipal principal, String rawRefreshToken, String clientIp) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            String hash = jwtService.hashToken(rawRefreshToken);
            refreshTokenRepository.findByTokenHash(hash).ifPresent(rt -> {
                rt.setRevoked(true);
                refreshTokenRepository.save(rt);
            });
        } else {
            refreshTokenRepository.revokeAllByUserId(principal.getId());
        }
        auditLogService.record(principal.getId(), principal.getUsername(), "LOGOUT", "AUTH",
                String.valueOf(principal.getId()), "Đăng xuất khỏi hệ thống", clientIp);
    }

    @Transactional
    public void changePassword(UserPrincipal principal, ChangePasswordRequest request, String clientIp) {
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new BadRequestException("Không tìm thấy người dùng"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllByUserId(user.getId());
        auditLogService.record(user.getId(), user.getUsername(), "PASSWORD_CHANGED", "USER",
                String.valueOf(user.getId()), "Đổi mật khẩu tài khoản", clientIp);
    }

    private AuthResponse issueTokenPair(User user, UserPrincipal principal) {
        String accessToken = jwtService.generateAccessToken(principal);
        String rawRefresh = jwtService.generateOpaqueRefreshToken();

        RefreshToken refreshEntity = new RefreshToken();
        refreshEntity.setUser(user);
        refreshEntity.setTokenHash(jwtService.hashToken(rawRefresh));
        refreshEntity.setExpiresAt(Instant.now().plusMillis(jwtService.getRefreshExpirationMs()));
        refreshTokenRepository.save(refreshEntity);

        return new AuthResponse(
                accessToken,
                rawRefresh,
                "Bearer",
                jwtService.getAccessExpirationMs(),
                dtoMapper.toAuthUserDto(user)
        );
    }
}
