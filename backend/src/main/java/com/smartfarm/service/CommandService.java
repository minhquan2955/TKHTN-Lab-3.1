package com.smartfarm.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartfarm.dto.CommandRequest;
import com.smartfarm.dto.CommandResponse;
import com.smartfarm.entity.*;
import com.smartfarm.event.RealtimeEventPublisher;
import com.smartfarm.exception.BadRequestException;
import com.smartfarm.exception.ResourceNotFoundException;
import com.smartfarm.mqtt.MqttPublisher;
import com.smartfarm.mqtt.MqttTopicService;
import com.smartfarm.repository.CommandLogRepository;
import com.smartfarm.repository.FarmConfigRepository;
import com.smartfarm.security.AccessControlService;
import com.smartfarm.security.UserPrincipal;
import com.smartfarm.util.DtoMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class CommandService {
    private static final Logger log = LoggerFactory.getLogger(CommandService.class);

    private static final Set<String> BOOLEAN_METHODS = Set.of(
            "setAutoMode", "setPump", "setValveA", "setValveB",
            "setFan", "setLamp", "setMist",
            "irrigateA", "irrigateB", "irrigateBoth",
            "allOff", "stopWater", "resetAlarm", "muteAlarm"
    );

    private static final Set<String> NUMERIC_METHODS = Set.of(
            "setSoilOn", "setSoilOff", "setTempOn", "setTempOff", "setLightOn", "setLightOff"
    );

    private final CommandLogRepository commandLogRepository;
    private final FarmConfigRepository farmConfigRepository;
    private final AccessControlService accessControlService;
    private final MqttPublisher mqttPublisher;
    private final MqttTopicService topicService;
    private final PendingCommandRegistry pendingRegistry;
    private final RealtimeEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final DtoMapper dtoMapper;
    private final ObjectMapper objectMapper;
    private final int commandTimeoutSeconds;

    public CommandService(
            CommandLogRepository commandLogRepository,
            FarmConfigRepository farmConfigRepository,
            AccessControlService accessControlService,
            MqttPublisher mqttPublisher,
            MqttTopicService topicService,
            PendingCommandRegistry pendingRegistry,
            RealtimeEventPublisher eventPublisher,
            AuditLogService auditLogService,
            DtoMapper dtoMapper,
            ObjectMapper objectMapper,
            @Value("${app.command.timeout-seconds:10}") int commandTimeoutSeconds) {
        this.commandLogRepository = commandLogRepository;
        this.farmConfigRepository = farmConfigRepository;
        this.accessControlService = accessControlService;
        this.mqttPublisher = mqttPublisher;
        this.topicService = topicService;
        this.pendingRegistry = pendingRegistry;
        this.eventPublisher = eventPublisher;
        this.auditLogService = auditLogService;
        this.dtoMapper = dtoMapper;
        this.objectMapper = objectMapper;
        this.commandTimeoutSeconds = commandTimeoutSeconds;
    }

    @Transactional
    public CommandResponse sendCommand(Long deviceId, CommandRequest request, String clientIp) {
        UserPrincipal actor = accessControlService.currentUser();
        Device device = accessControlService.requireDeviceControlAccess(deviceId);

        if (device.getStatus() != DeviceStatus.ONLINE) {
            throw new BadRequestException("Thiết bị đang OFFLINE, không thể gửi lệnh điều khiển từ xa");
        }

        String method = request.method().trim();
        Object validatedParams = validateMethodAndParams(device.getFarm().getId(), method, request.params());

        String requestId = "cmd-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        Instant now = Instant.now();
        Instant expiresAt = now.plusSeconds(commandTimeoutSeconds);

        CommandLog logEntry = new CommandLog();
        logEntry.setRequestId(requestId);
        logEntry.setDevice(device);
        logEntry.setMethod(method);
        logEntry.setParamsJson(serializeParams(validatedParams));
        logEntry.setRequestedBy(actor.getId());
        logEntry.setRequestedByUsername(actor.getUsername());
        logEntry.setStatus(CommandStatus.PENDING);
        logEntry.setCreatedAt(now);
        logEntry.setExpiresAt(expiresAt);
        CommandLog saved = commandLogRepository.save(logEntry);

        pendingRegistry.register(requestId);

        Map<String, Object> mqttPayload = new LinkedHashMap<>();
        mqttPayload.put("method", method);
        mqttPayload.put("params", validatedParams);
        mqttPayload.put("expiresAt", expiresAt.toEpochMilli());

        String topic = topicService.rpcRequestTopic(device.getDeviceCode(), requestId);
        try {
            String json = objectMapper.writeValueAsString(mqttPayload);
            mqttPublisher.publish(topic, json, false); // NEVER retain RPC commands
            saved.setStatus(CommandStatus.SENT);
            saved.setSentAt(Instant.now());
            saved = commandLogRepository.save(saved);
        } catch (Exception ex) {
            pendingRegistry.cancel(requestId);
            saved.setStatus(CommandStatus.FAILED);
            saved.setErrorMessage("Lỗi gửi MQTT: " + ex.getMessage());
            saved.setCompletedAt(Instant.now());
            saved = commandLogRepository.save(saved);
            CommandResponse failedDto = dtoMapper.toCommandResponse(saved);
            eventPublisher.publishCommandUpdate(device.getId(), failedDto);
            throw new BadRequestException("Không thể gửi lệnh tới HiveMQ Broker: " + ex.getMessage());
        }

        CommandResponse dto = dtoMapper.toCommandResponse(saved);
        eventPublisher.publishCommandUpdate(device.getId(), dto);
        auditLogService.record(actor.getId(), actor.getUsername(), "COMMAND_SENT", "DEVICE",
                String.valueOf(device.getId()), "Gửi RPC " + method + " (" + saved.getParamsJson() + ") reqId=" + requestId, clientIp);
        return dto;
    }

    @Transactional
    public void handleRpcResponse(String deviceCode, String requestId, JsonNode payload) {
        Optional<CommandLog> opt = commandLogRepository.findByRequestId(requestId);
        if (opt.isEmpty()) {
            log.warn("Nhận RPC response cho requestId không tồn tại: {} (device={})", requestId, deviceCode);
            return;
        }

        CommandLog cmd = opt.get();
        if (!cmd.getDevice().getDeviceCode().equals(deviceCode)) {
            log.warn("RPC response deviceCode không khớp! expected={}, actual={}, requestId={}",
                    cmd.getDevice().getDeviceCode(), deviceCode, requestId);
            return;
        }

        if (cmd.getStatus() != CommandStatus.PENDING && cmd.getStatus() != CommandStatus.SENT) {
            log.info("Bỏ qua RPC response trùng hoặc sau khi đã kết thúc: requestId={}, status={}",
                    requestId, cmd.getStatus());
            return;
        }

        boolean success = payload.path("success").asBoolean(false);
        String message = payload.path("message").asText("");

        cmd.setStatus(success ? CommandStatus.SUCCESS : CommandStatus.REJECTED);
        cmd.setResponsePayload(payload.toString());
        if (!success) {
            cmd.setErrorMessage(message.isBlank() ? "Thiết bị từ chối thực thi lệnh" : message);
        }
        cmd.setCompletedAt(Instant.now());
        CommandLog saved = commandLogRepository.save(cmd);

        if (success) {
            applyConfigChangeOnSuccess(saved);
        }

        CommandResponse dto = dtoMapper.toCommandResponse(saved);
        pendingRegistry.complete(requestId, dto);
        eventPublisher.publishCommandUpdate(saved.getDevice().getId(), dto);
    }

    @Transactional(readOnly = true)
    public Page<CommandResponse> listDeviceCommands(Long deviceId, Pageable pageable) {
        accessControlService.requireDeviceAccess(deviceId);
        return commandLogRepository.findByDeviceIdOrderByCreatedAtDesc(deviceId, pageable)
                .map(dtoMapper::toCommandResponse);
    }

    @Transactional(readOnly = true)
    public Page<CommandResponse> listAllAccessibleCommands(Pageable pageable) {
        UserPrincipal user = accessControlService.currentUser();
        List<Long> deviceIds = accessControlService.accessibleDevices(user).stream()
                .map(Device::getId).toList();
        if (deviceIds.isEmpty()) {
            return Page.empty(pageable);
        }
        return commandLogRepository.findByDeviceIdInOrderByCreatedAtDesc(deviceIds, pageable)
                .map(dtoMapper::toCommandResponse);
    }

    @Transactional(readOnly = true)
    public CommandResponse getByRequestId(String requestId) {
        CommandLog cmd = commandLogRepository.findByRequestId(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lệnh requestId=" + requestId));
        accessControlService.requireDeviceAccess(cmd.getDevice().getId());
        return dtoMapper.toCommandResponse(cmd);
    }

    private Object validateMethodAndParams(Long farmId, String method, Object rawParams) {
        if (BOOLEAN_METHODS.contains(method)) {
            if (!(rawParams instanceof Boolean b)) {
                throw new BadRequestException("Lệnh " + method + " yêu cầu tham số boolean (true/false)");
            }
            return b;
        }
        if (NUMERIC_METHODS.contains(method)) {
            if (!(rawParams instanceof Number num)) {
                throw new BadRequestException("Lệnh " + method + " yêu cầu tham số số hợp lệ");
            }
            double val = num.doubleValue();
            if (Double.isNaN(val) || Double.isInfinite(val)) {
                throw new BadRequestException("Giá trị ngưỡng không hợp lệ");
            }
            FarmConfig cfg = farmConfigRepository.findByFarmId(farmId).orElse(null);
            validateThresholdValue(method, val, cfg);
            return (method.startsWith("setTemp")) ? val : (int) Math.round(val);
        }
        throw new BadRequestException("Method RPC không được firmware hỗ trợ: " + method);
    }

    private void validateThresholdValue(String method, double val, FarmConfig cfg) {
        int soilOn = cfg != null ? cfg.getSoilOn() : 30;
        int soilOff = cfg != null ? cfg.getSoilOff() : 60;
        double tempOn = cfg != null ? cfg.getTempOn() : 35.0;
        double tempOff = cfg != null ? cfg.getTempOff() : 32.0;
        int lightOn = cfg != null ? cfg.getLightOn() : 30;
        int lightOff = cfg != null ? cfg.getLightOff() : 40;

        switch (method) {
            case "setSoilOn" -> {
                if (val < 0 || val >= soilOff || Math.floor(val) != val) {
                    throw new BadRequestException("Ngưỡng bật tưới (soilOn) phải là số nguyên từ 0 đến < " + soilOff);
                }
            }
            case "setSoilOff" -> {
                if (val <= soilOn || val > 100 || Math.floor(val) != val) {
                    throw new BadRequestException("Ngưỡng tắt tưới (soilOff) phải là số nguyên từ > " + soilOn + " đến 100");
                }
            }
            case "setTempOn" -> {
                if (val <= tempOff || val > 60.0) {
                    throw new BadRequestException("Ngưỡng bật quạt (tempOn) phải > " + tempOff + " và <= 60°C");
                }
            }
            case "setTempOff" -> {
                if (val < 0.0 || val >= tempOn) {
                    throw new BadRequestException("Ngưỡng tắt quạt (tempOff) phải từ 0 đến < " + tempOn + "°C");
                }
            }
            case "setLightOn" -> {
                if (val < 0 || val >= lightOff || Math.floor(val) != val) {
                    throw new BadRequestException("Ngưỡng bật đèn (lightOn) phải là số nguyên từ 0 đến < " + lightOff);
                }
            }
            case "setLightOff" -> {
                if (val <= lightOn || val > 100 || Math.floor(val) != val) {
                    throw new BadRequestException("Ngưỡng tắt đèn (lightOff) phải là số nguyên từ > " + lightOn + " đến 100");
                }
            }
            default -> throw new BadRequestException("Method ngưỡng không hợp lệ");
        }
    }

    private void applyConfigChangeOnSuccess(CommandLog cmd) {
        farmConfigRepository.findByFarmId(cmd.getDevice().getFarm().getId()).ifPresent(cfg -> {
            try {
                JsonNode p = objectMapper.readTree(cmd.getParamsJson());
                switch (cmd.getMethod()) {
                    case "setAutoMode" -> cfg.setAutoMode(p.asBoolean());
                    case "allOff", "stopWater" -> {
                        if (p.asBoolean()) cfg.setAutoMode(false);
                    }
                    case "setSoilOn" -> cfg.setSoilOn(p.asInt());
                    case "setSoilOff" -> cfg.setSoilOff(p.asInt());
                    case "setTempOn" -> cfg.setTempOn(p.asDouble());
                    case "setTempOff" -> cfg.setTempOff(p.asDouble());
                    case "setLightOn" -> cfg.setLightOn(p.asInt());
                    case "setLightOff" -> cfg.setLightOff(p.asInt());
                    default -> { return; }
                }
                farmConfigRepository.save(cfg);
            } catch (Exception ignored) {}
        });
    }

    private String serializeParams(Object params) {
        try {
            return objectMapper.writeValueAsString(params);
        } catch (JsonProcessingException e) {
            return String.valueOf(params);
        }
    }
}
