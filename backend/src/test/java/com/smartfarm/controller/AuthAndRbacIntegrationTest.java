package com.smartfarm.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartfarm.dto.CreateUserRequest;
import com.smartfarm.dto.FarmRequest;
import com.smartfarm.dto.LoginRequest;
import com.smartfarm.dto.RefreshTokenRequest;
import com.smartfarm.entity.Device;
import com.smartfarm.entity.DeviceStatus;
import com.smartfarm.entity.Telemetry;
import com.smartfarm.mqtt.MqttPublisher;
import com.smartfarm.repository.DeviceRepository;
import com.smartfarm.repository.TelemetryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthAndRbacIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private DeviceRepository deviceRepository;
    @Autowired private TelemetryRepository telemetryRepository;
    @MockitoBean private MqttPublisher mqttPublisher;

    private String loginAndGetAccessToken(String username, String password) throws Exception {
        String body = objectMapper.writeValueAsString(new LoginRequest(username, password));
        String resp = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        JsonNode node = objectMapper.readTree(resp);
        return node.get("accessToken").asText();
    }

    @Test
    void irrigationHistoryUsesBothValvesAndKeepsInterruptedSessionsUnconfirmed() throws Exception {
        String token = loginAndGetAccessToken("admin", "TestAdminPassword123!");
        Device device = deviceRepository.findByDeviceCode("esp32-farm-01").orElseThrow();
        Instant now = Instant.now();
        device.setStatus(DeviceStatus.ONLINE);
        device.setLastSeenAt(now);
        deviceRepository.save(device);

        Telemetry lowWaterStop = irrigationSample(device, now.minusSeconds(44), false, false, 0, true);
        lowWaterStop.setWaterLocked(true);
        telemetryRepository.saveAll(List.of(
                irrigationSample(device, now.minusSeconds(50), true, false, 1, true),
                irrigationSample(device, now.minusSeconds(47), true, true, 4, true),
                lowWaterStop,
                irrigationSample(device, now.minusSeconds(27), false, true, 2, false),
                irrigationSample(device, now.minusSeconds(2), true, false, 1, true)
        ));

        String path = "/api/v1/devices/" + device.getId() + "/telemetry/irrigation-sessions";
        mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(path).header("Authorization", "Bearer " + token).param("hours", "25"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].zone").value("A"))
                .andExpect(jsonPath("$[0].outcome").value("RUNNING"))
                .andExpect(jsonPath("$[1].zone").value("B"))
                .andExpect(jsonPath("$[1].autoModeAtStart").value(false))
                .andExpect(jsonPath("$[1].outcome").value("UNCONFIRMED"))
                .andExpect(jsonPath("$[1].stoppedAt").isEmpty())
                .andExpect(jsonPath("$[2].zone").value("B"))
                .andExpect(jsonPath("$[2].outcome").value("LOW_WATER"))
                .andExpect(jsonPath("$[3].zone").value("A"))
                .andExpect(jsonPath("$[3].outcome").value("LOW_WATER"))
                .andExpect(jsonPath("$[3].stoppedAt").isNotEmpty());
    }

    private Telemetry irrigationSample(Device device, Instant recordedAt, boolean valveA, boolean valveB,
                                      int pumpRuntime, boolean autoMode) {
        Telemetry sample = new Telemetry();
        sample.setDevice(device);
        sample.setRecordedAt(recordedAt);
        sample.setPumpState(valveA || valveB);
        sample.setValveAState(valveA);
        sample.setValveBState(valveB);
        sample.setPumpRuntime(pumpRuntime);
        sample.setAutoMode(autoMode);
        sample.setWaterValid(true);
        return sample;
    }

    @Test
    void fullAuthRefreshRbacAndResourceIsolationFlow() throws Exception {
        // Unauthenticated request -> 401
        mockMvc.perform(get("/api/v1/devices")).andExpect(status().isUnauthorized());

        // Public health check -> 200
        mockMvc.perform(get("/api/v1/health/system"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.backendStatus").value("UP"))
                .andExpect(jsonPath("$.databaseStatus").value("UP"));

        // Admin login & refresh token rotation
        String loginBody = objectMapper.writeValueAsString(new LoginRequest("admin", "TestAdminPassword123!"));
        String loginResp = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode authJson = objectMapper.readTree(loginResp);
        String adminToken = authJson.get("accessToken").asText();
        String refreshToken = authJson.get("refreshToken").asText();

        // Refresh succeeds once, second reuse fails
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken))))
                .andExpect(status().isUnauthorized());

        // Create second farm (not assigned to viewer)
        String farm2Resp = mockMvc.perform(post("/api/v1/farms")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new FarmRequest("Farm 2", "Private", "HN"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Long farm2Id = objectMapper.readTree(farm2Resp).get("id").asLong();

        // Create VIEWER assigned only to Farm 1, and OPERATOR assigned to Farm 1
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateUserRequest(
                                "viewer1", "viewer1@smartfarm.local", "Viewer 1", "ViewerPass123!",
                                List.of("VIEWER"), List.of(1L)))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateUserRequest(
                                "operator1", "op1@smartfarm.local", "Operator 1", "OperatorPass123!",
                                List.of("OPERATOR"), List.of(1L)))))
                .andExpect(status().isCreated());

        String viewerToken = loginAndGetAccessToken("viewer1", "ViewerPass123!");
        String operatorToken = loginAndGetAccessToken("operator1", "OperatorPass123!");

        var device = deviceRepository.findByDeviceCode("esp32-farm-01").orElseThrow();
        device.setStatus(DeviceStatus.ONLINE);
        deviceRepository.save(device);

        // VIEWER can view Farm 1 device, CANNOT access Farm 2 (403), CANNOT send commands (403), CANNOT list users (403)
        mockMvc.perform(get("/api/v1/devices/" + device.getId())
                        .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/farms/" + farm2Id)
                        .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/devices/" + device.getId() + "/commands")
                        .header("Authorization", "Bearer " + viewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"setFan\",\"params\":true}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + viewerToken))
                .andExpect(status().isForbidden());

        // OPERATOR can send command to Farm 1 device (202 Accepted)
        mockMvc.perform(post("/api/v1/devices/" + device.getId() + "/commands")
                        .header("Authorization", "Bearer " + operatorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"setFan\",\"params\":true}"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("SENT"));
    }
}
