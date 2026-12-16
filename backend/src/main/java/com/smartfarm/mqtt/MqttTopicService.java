package com.smartfarm.mqtt;

import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.regex.Pattern;

@Service
public class MqttTopicService {
    private static final Pattern SAFE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    private final MqttProperties properties;

    public MqttTopicService(MqttProperties properties) {
        this.properties = properties;
    }

    public String telemetryFilter() {
        return "smartfarm/" + properties.getNamespace() + "/+/telemetry";
    }

    public String rpcResponseFilter() {
        return "smartfarm/" + properties.getNamespace() + "/+/rpc/response/+";
    }

    public String statusFilter() {
        return "smartfarm/" + properties.getNamespace() + "/+/status";
    }

    public String alarmFilter() {
        return "smartfarm/" + properties.getNamespace() + "/+/alarm";
    }

    public String[] allSubscriptionFilters() {
        return new String[]{
                telemetryFilter(),
                rpcResponseFilter(),
                statusFilter(),
                alarmFilter()
        };
    }

    public String rpcRequestTopic(String deviceCode, String requestId) {
        return "smartfarm/" + properties.getNamespace() + "/" + deviceCode + "/rpc/request/" + requestId;
    }

    public Optional<ParsedTopic> parseIncomingTopic(String topic) {
        if (topic == null || topic.isBlank()) {
            return Optional.empty();
        }
        String[] parts = topic.split("/");
        if (parts.length < 4 || !"smartfarm".equals(parts[0])) {
            return Optional.empty();
        }
        String ns = parts[1];
        if (!properties.getNamespace().equals(ns)) {
            return Optional.empty();
        }
        String deviceCode = parts[2];
        if (!SAFE_ID_PATTERN.matcher(deviceCode).matches()) {
            return Optional.empty();
        }
        if (parts.length == 4) {
            return switch (parts[3]) {
                case "telemetry" -> Optional.of(new ParsedTopic(TopicKind.TELEMETRY, deviceCode, null));
                case "status" -> Optional.of(new ParsedTopic(TopicKind.STATUS, deviceCode, null));
                case "alarm" -> Optional.of(new ParsedTopic(TopicKind.ALARM, deviceCode, null));
                default -> Optional.empty();
            };
        }
        if (parts.length == 6 && "rpc".equals(parts[3]) && "response".equals(parts[4])) {
            String requestId = parts[5];
            if (!SAFE_ID_PATTERN.matcher(requestId).matches()) {
                return Optional.empty();
            }
            return Optional.of(new ParsedTopic(TopicKind.RPC_RESPONSE, deviceCode, requestId));
        }
        return Optional.empty();
    }

    public enum TopicKind {
        TELEMETRY,
        RPC_RESPONSE,
        STATUS,
        ALARM
    }

    public record ParsedTopic(TopicKind kind, String deviceCode, String requestId) {}
}
