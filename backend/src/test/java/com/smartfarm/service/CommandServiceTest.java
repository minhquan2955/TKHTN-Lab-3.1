package com.smartfarm.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartfarm.dto.CommandRequest;
import com.smartfarm.entity.CommandStatus;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.exception.BadRequestException;
import com.smartfarm.mqtt.MqttPublisher;
import com.smartfarm.repository.CommandLogRepository;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.repository.UserRepository;
import com.smartfarm.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class CommandServiceTest {

    @Autowired private CommandService commandService;
    @Autowired private CommandTimeoutService commandTimeoutService;
    @Autowired private DeviceRepository deviceRepository;
    @Autowired private CommandLogRepository commandLogRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private ObjectMapper objectMapper;

    @MockitoBean private MqttPublisher mqttPublisher;

    private void authenticateAsAdmin() {
        var admin = userRepository.findByUsername("admin").orElseThrow();
        var principal = new UserPrincipal(admin);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    @Test
    void rejectsOfflineDeviceAndInvalidMethodsAndValidatesRpcLifecycle() throws Exception {
        authenticateAsAdmin();
        var device = deviceRepository.findByDeviceCode("esp32-farm-01").orElseThrow();

        // 1. Offline device rejected
        device.setStatus(DeviceStatus.OFFLINE);
        deviceRepository.save(device);
        assertThatThrownBy(() -> commandService.sendCommand(device.getId(), new CommandRequest("setFan", true), "127.0.0.1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("OFFLINE");

        // Bring device ONLINE
        device.setStatus(DeviceStatus.ONLINE);
        deviceRepository.save(device);

        // 2. Unknown method rejected
        assertThatThrownBy(() -> commandService.sendCommand(device.getId(), new CommandRequest("unknownMethod", true), "127.0.0.1"))
                .isInstanceOf(BadRequestException.class);

        // 3. Invalid hysteresis threshold rejected (soilOn >= soilOff=60)
        assertThatThrownBy(() -> commandService.sendCommand(device.getId(), new CommandRequest("setSoilOn", 70), "127.0.0.1"))
                .isInstanceOf(BadRequestException.class);

        // 4. Valid command transitions PENDING -> SENT (never retained, never SUCCESS on publish)
        var sentResp = commandService.sendCommand(device.getId(), new CommandRequest("setFan", true), "127.0.0.1");
        assertThat(sentResp.status()).isEqualTo(CommandStatus.SENT);
        verify(mqttPublisher).publish(
                eq("smartfarm/sf-lab31-test/esp32-farm-01/rpc/request/" + sentResp.requestId()),
                anyString(),
                eq(false));

        // 5. Mismatched deviceCode in RPC response is ignored (TC24)
        var successPayload = objectMapper.readTree("""
                {"requestId":"%s","method":"setFan","success":true,"message":"OK","fan":true}
                """.formatted(sentResp.requestId()));
        commandService.handleRpcResponse("other-device", sentResp.requestId(), successPayload);
        assertThat(commandService.getByRequestId(sentResp.requestId()).status()).isEqualTo(CommandStatus.SENT);

        // 6. Matching deviceCode updates to SUCCESS
        commandService.handleRpcResponse("esp32-farm-01", sentResp.requestId(), successPayload);
        assertThat(commandService.getByRequestId(sentResp.requestId()).status()).isEqualTo(CommandStatus.SUCCESS);

        // 7. Timeout service transitions expired SENT command to TIMEOUT (TC23)
        var cmd2 = commandService.sendCommand(device.getId(), new CommandRequest("setLamp", true), "127.0.0.1");
        var entity2 = commandLogRepository.findByRequestId(cmd2.requestId()).orElseThrow();
        entity2.setExpiresAt(Instant.now().minusSeconds(5));
        commandLogRepository.save(entity2);

        commandTimeoutService.expireTimedOutCommands();
        assertThat(commandService.getByRequestId(cmd2.requestId()).status()).isEqualTo(CommandStatus.TIMEOUT);
    }
}
