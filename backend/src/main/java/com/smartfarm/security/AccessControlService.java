package com.smartfarm.security;

import com.smartfarm.entity.Device;
import com.smartfarm.entity.Farm;
import com.smartfarm.exception.ForbiddenException;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.repository.FarmRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AccessControlService {
    private final FarmRepository farmRepository;
    private final DeviceRepository deviceRepository;

    public AccessControlService(FarmRepository farmRepository, DeviceRepository deviceRepository) {
        this.farmRepository = farmRepository;
        this.deviceRepository = deviceRepository;
    }

    public UserPrincipal currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
            throw new ForbiddenException("Yêu cầu xác thực hợp lệ");
        }
        return principal;
    }

    public boolean canAccessFarm(UserPrincipal user, Long farmId) {
        if (user.isAdmin()) {
            return true;
        }
        return farmRepository.hasAccess(farmId, user.getId());
    }

    public Farm requireFarmAccess(Long farmId) {
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nông trại ID=" + farmId));
        UserPrincipal user = currentUser();
        if (!canAccessFarm(user, farmId)) {
            throw new ForbiddenException("Bạn không có quyền truy cập nông trại này");
        }
        return farm;
    }

    public Device requireDeviceAccess(Long deviceId) {
        Device device = deviceRepository.findById(deviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thiết bị ID=" + deviceId));
        UserPrincipal user = currentUser();
        if (!canAccessFarm(user, device.getFarm().getId())) {
            throw new ForbiddenException("Bạn không có quyền truy cập thiết bị này");
        }
        return device;
    }

    public Device requireDeviceControlAccess(Long deviceId) {
        UserPrincipal user = currentUser();
        if (!user.isOperatorOrAdmin()) {
            throw new ForbiddenException("Tài khoản VIEWER không có quyền điều khiển thiết bị");
        }
        return requireDeviceAccess(deviceId);
    }

    public List<Device> accessibleDevices(UserPrincipal user) {
        if (user.isAdmin()) {
            return deviceRepository.findAll();
        }
        return deviceRepository.findAccessibleDevices(user.getId());
    }

    public List<Farm> accessibleFarms(UserPrincipal user) {
        if (user.isAdmin()) {
            return farmRepository.findAll();
        }
        return farmRepository.findAccessibleFarms(user.getId());
    }
}
