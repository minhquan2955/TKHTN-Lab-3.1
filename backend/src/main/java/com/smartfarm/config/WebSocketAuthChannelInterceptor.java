package com.smartfarm.config;

import com.smartfarm.entity.Device;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.CustomUserDetailsService;
import com.smartfarm.security.JwtService;
import com.smartfarm.security.UserPrincipal;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {
    private static final Pattern DEVICE_TOPIC_PATTERN =
            Pattern.compile("^/topic/(?:telemetry|commands|alarms)/(\\d+)$|^/topic/devices/(\\d+)/status$");

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;
    private final AccessControlService accessControlService;
    private final DeviceRepository deviceRepository;

    public WebSocketAuthChannelInterceptor(
            JwtService jwtService,
            CustomUserDetailsService userDetailsService,
            AccessControlService accessControlService,
            DeviceRepository deviceRepository) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.accessControlService = accessControlService;
        this.deviceRepository = deviceRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                throw new MessagingException("Thiếu JWT Authorization header cho kết nối WebSocket");
            }
            String token = authHeader.substring(7).trim();
            String username = jwtService.extractUsername(token);
            UserPrincipal principal = (UserPrincipal) userDetailsService.loadUserByUsername(username);
            if (!principal.isEnabled()) {
                throw new MessagingException("Tài khoản đã bị vô hiệu hóa");
            }
            UsernamePasswordAuthenticationToken auth =
                    new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
            accessor.setUser(auth);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            if (!(accessor.getUser() instanceof UsernamePasswordAuthenticationToken auth)
                    || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
                throw new MessagingException("Kết nối WebSocket chưa được xác thực");
            }
            String destination = accessor.getDestination();
            if (destination != null) {
                Matcher matcher = DEVICE_TOPIC_PATTERN.matcher(destination);
                if (matcher.matches()) {
                    String idStr = matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
                    Long deviceId = Long.parseLong(idStr);
                    Device device = deviceRepository.findById(deviceId)
                            .orElseThrow(() -> new MessagingException("Thiết bị không tồn tại"));
                    if (!accessControlService.canAccessFarm(principal, device.getFarm().getId())) {
                        throw new MessagingException("Không có quyền theo dõi thiết bị ID=" + deviceId);
                    }
                }
            }
        }
        return message;
    }
}
