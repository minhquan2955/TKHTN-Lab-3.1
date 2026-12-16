package com.smartfarm.mqtt;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.eclipse.paho.client.mqttv3.IMqttDeliveryToken;
import org.eclipse.paho.client.mqttv3.MqttCallbackExtended;
import org.eclipse.paho.client.mqttv3.MqttMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;

@Component
public class MqttMessageHandler implements MqttCallbackExtended {
    private static final Logger log = LoggerFactory.getLogger(MqttMessageHandler.class);

    private final MqttConnectionManager connectionManager;
    private final MqttTopicService topicService;
    private final MqttProperties properties;
    private final ObjectMapper objectMapper;
    private final Executor mqttMessageExecutor;
    private final TelemetryMessageHandler telemetryHandler;
    private final RpcResponseHandler rpcResponseHandler;
    private final DeviceStatusHandler deviceStatusHandler;
    private final AlarmMessageHandler alarmHandler;
    private final ConcurrentHashMap<String, Object> deviceLocks = new ConcurrentHashMap<>();

    public MqttMessageHandler(
            MqttConnectionManager connectionManager,
            MqttTopicService topicService,
            MqttProperties properties,
            ObjectMapper objectMapper,
            @Qualifier("mqttMessageExecutor") Executor mqttMessageExecutor,
            TelemetryMessageHandler telemetryHandler,
            RpcResponseHandler rpcResponseHandler,
            DeviceStatusHandler deviceStatusHandler,
            AlarmMessageHandler alarmHandler) {
        this.connectionManager = connectionManager;
        this.topicService = topicService;
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.mqttMessageExecutor = mqttMessageExecutor;
        this.telemetryHandler = telemetryHandler;
        this.rpcResponseHandler = rpcResponseHandler;
        this.deviceStatusHandler = deviceStatusHandler;
        this.alarmHandler = alarmHandler;
    }

    @Override
    public void connectComplete(boolean reconnect, String serverURI) {
        connectionManager.markConnected();
        log.info("MQTT {} tới {}. Đang đăng ký các topic...", reconnect ? "tái kết nối" : "kết nối", serverURI);
        subscribeAll();
    }

    public void subscribeAll() {
        try {
            String[] filters = topicService.allSubscriptionFilters();
            int[] qos = new int[filters.length];
            Arrays.fill(qos, properties.getQos());
            connectionManager.subscribe(filters, qos);
            log.info("Đã subscribe {} topic MQTT dưới namespace {}", filters.length, properties.getNamespace());
        } catch (Exception e) {
            connectionManager.markConnectionLost("Subscribe failed: " + e.getMessage());
            log.error("Không thể subscribe MQTT topics: {}", e.getMessage());
        }
    }

    @Override
    public void connectionLost(Throwable cause) {
        String msg = cause != null ? cause.getMessage() : "Unknown reason";
        connectionManager.markConnectionLost(msg);
        log.warn("Mất kết nối MQTT Broker: {}", msg);
    }

    @Override
    public void messageArrived(String topic, MqttMessage message) {
        byte[] raw = message.getPayload();
        if (raw == null || raw.length == 0 || raw.length > properties.getMaxPayloadBytes()) {
            log.warn("Bỏ qua bản tin MQTT có kích thước không hợp lệ ({} bytes) tại topic={}",
                    raw == null ? 0 : raw.length, topic);
            return;
        }

        var parsedOpt = topicService.parseIncomingTopic(topic);
        if (parsedOpt.isEmpty()) {
            log.debug("Bỏ qua bản tin MQTT sai cấu trúc topic hoặc khác namespace: {}", topic);
            return;
        }

        String jsonText = new String(raw, StandardCharsets.UTF_8);
        MqttTopicService.ParsedTopic parsed = parsedOpt.get();

        // Dispatch asynchronously so Paho MQTT network thread is NEVER blocked by DB queries
        mqttMessageExecutor.execute(() -> processAsync(parsed, jsonText, topic));
    }

    public void processAsync(MqttTopicService.ParsedTopic parsed, String jsonText, String rawTopic) {
        Object lock = deviceLocks.computeIfAbsent(parsed.deviceCode(), k -> new Object());
        synchronized (lock) {
            try {
                JsonNode payload = objectMapper.readTree(jsonText);
                switch (parsed.kind()) {
                    case TELEMETRY -> telemetryHandler.handle(parsed.deviceCode(), payload);
                    case RPC_RESPONSE -> rpcResponseHandler.handle(parsed.deviceCode(), parsed.requestId(), payload);
                    case STATUS -> deviceStatusHandler.handle(parsed.deviceCode(), payload);
                    case ALARM -> alarmHandler.handle(parsed.deviceCode(), payload);
                }
            } catch (Exception e) {
                log.warn("Lỗi xử lý bản tin MQTT topic={}: {}", rawTopic, e.getMessage());
            }
        }
    }

    @Override
    public void deliveryComplete(IMqttDeliveryToken token) {
        // No-op
    }
}
