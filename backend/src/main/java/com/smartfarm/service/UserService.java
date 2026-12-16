package com.smartfarm.service;

import com.smartfarm.dto.CreateUserRequest;
import com.smartfarm.dto.UpdateUserRequest;
import com.smartfarm.dto.UserResponse;
import com.smartfarm.entity.Farm;
import com.smartfarm.entity.Role;
import com.smartfarm.entity.User;
import com.smartfarm.exception.BadRequestException;
import com.smartfarm.exception.ConflictException;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.FarmRepository;
import com.smartfarm.repository.RoleRepository;
import com.smartfarm.repository.UserRepository;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final FarmRepository farmRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;

    public UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            FarmRepository farmRepository,
            PasswordEncoder passwordEncoder,
            AuditLogService auditLogService,
            DtoMapper dtoMapper) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.farmRepository = farmRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listAll() {
        return userRepository.findAll().stream()
                .map(u -> {
                    List<Long> farmIds = farmRepository.findAccessibleFarms(u.getId())
                            .stream().map(Farm::getId).toList();
                    return dtoMapper.toUserResponse(u, farmIds);
                })
                .toList();
    }

    @Transactional
    public UserResponse create(CreateUserRequest request, UserPrincipal actor, String ip) {
        if (userRepository.existsByUsername(request.username())) {
            throw new ConflictException("Tên đăng nhập đã tồn tại");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new ConflictException("Email đã được sử dụng");
        }

        User user = new User();
        user.setUsername(request.username().trim());
        user.setEmail(request.email().trim());
        user.setFullName(request.fullName());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setEnabled(true);
        user.setRoles(resolveRoles(request.roles()));
        User saved = userRepository.save(user);

        if (request.farmIds() != null) {
            syncUserFarms(saved, request.farmIds());
        }

        auditLogService.record(actor.getId(), actor.getUsername(), "USER_CREATED", "USER",
                String.valueOf(saved.getId()), "Tạo tài khoản " + saved.getUsername(), ip);

        List<Long> farmIds = farmRepository.findAccessibleFarms(saved.getId()).stream().map(Farm::getId).toList();
        return dtoMapper.toUserResponse(saved, farmIds);
    }

    @Transactional
    public UserResponse update(Long id, UpdateUserRequest request, UserPrincipal actor, String ip) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng ID=" + id));

        if (request.email() != null && !request.email().equals(user.getEmail())) {
            if (userRepository.existsByEmail(request.email())) {
                throw new ConflictException("Email đã được sử dụng");
            }
            user.setEmail(request.email().trim());
        }
        if (request.fullName() != null) {
            user.setFullName(request.fullName());
        }
        if (request.enabled() != null) {
            if (user.getId().equals(actor.getId()) && !request.enabled()) {
                throw new BadRequestException("Không thể tự vô hiệu hóa tài khoản đang đăng nhập");
            }
            user.setEnabled(request.enabled());
        }
        if (request.roles() != null && !request.roles().isEmpty()) {
            user.setRoles(resolveRoles(request.roles()));
        }
        User saved = userRepository.save(user);

        if (request.farmIds() != null) {
            syncUserFarms(saved, request.farmIds());
        }

        auditLogService.record(actor.getId(), actor.getUsername(), "USER_UPDATED", "USER",
                String.valueOf(saved.getId()), "Cập nhật tài khoản " + saved.getUsername(), ip);

        List<Long> farmIds = farmRepository.findAccessibleFarms(saved.getId()).stream().map(Farm::getId).toList();
        return dtoMapper.toUserResponse(saved, farmIds);
    }

    private Set<Role> resolveRoles(List<String> roleNames) {
        Set<Role> roles = new HashSet<>();
        for (String name : roleNames) {
            String normalized = name.startsWith("ROLE_") ? name : "ROLE_" + name.toUpperCase();
            Role role = roleRepository.findByName(normalized)
                    .orElseThrow(() -> new BadRequestException("Vai trò không hợp lệ: " + name));
            roles.add(role);
        }
        return roles;
    }

    private void syncUserFarms(User user, List<Long> targetFarmIds) {
        Set<Long> targetSet = new HashSet<>(targetFarmIds);
        List<Farm> allFarms = farmRepository.findAll();
        for (Farm farm : allFarms) {
            boolean shouldMember = targetSet.contains(farm.getId());
            boolean isMember = farm.getMembers().stream().anyMatch(m -> m.getId().equals(user.getId()));
            if (shouldMember && !isMember) {
                farm.getMembers().add(user);
                farmRepository.save(farm);
            } else if (!shouldMember && isMember) {
                farm.getMembers().removeIf(m -> m.getId().equals(user.getId()));
                farmRepository.save(farm);
            }
        }
    }
}
