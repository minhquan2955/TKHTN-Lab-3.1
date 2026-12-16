package com.smartfarm.security;

import com.smartfarm.entity.Farm;
import com.smartfarm.entity.Role;
import com.smartfarm.entity.User;
import com.smartfarm.repository.FarmRepository;
import com.smartfarm.repository.RoleRepository;
import com.smartfarm.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Component
public class AdminBootstrapRunner implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final FarmRepository farmRepository;
    private final PasswordEncoder passwordEncoder;

    private final String adminUsername;
    private final String adminEmail;
    private final String adminPassword;

    public AdminBootstrapRunner(
            UserRepository userRepository,
            RoleRepository roleRepository,
            FarmRepository farmRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.security.bootstrap-admin.username:admin}") String adminUsername,
            @Value("${app.security.bootstrap-admin.email:admin@smartfarm.local}") String adminEmail,
            @Value("${app.security.bootstrap-admin.password:}") String adminPassword) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.farmRepository = farmRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }
        if (adminPassword == null || adminPassword.isBlank()) {
            log.warn("Không có tài khoản nào trong DB và APP_ADMIN_PASSWORD chưa được đặt; bỏ qua khởi tạo Admin tự động.");
            return;
        }
        Role adminRole = roleRepository.findByName("ROLE_ADMIN")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_ADMIN")));

        User admin = new User();
        admin.setUsername(adminUsername);
        admin.setEmail(adminEmail);
        admin.setFullName("Quản trị viên Hệ thống");
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setEnabled(true);
        admin.setRoles(Set.of(adminRole));
        User saved = userRepository.save(admin);

        farmRepository.findById(1L).ifPresent(farm -> {
            if (farm.getOwner() == null) {
                farm.setOwner(saved);
                farmRepository.save(farm);
            }
        });

        log.info("Đã khởi tạo tài khoản quản trị ban đầu từ biến môi trường: {}", adminUsername);
    }
}
