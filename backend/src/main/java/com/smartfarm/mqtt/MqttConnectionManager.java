package com.smartfarm.mqtt;

import jakarta.annotation.PreDestroy;
import org.eclipse.paho.client.mqttv3.MqttCallbackExtended;
import org.eclipse.paho.client.mqttv3.MqttClient;
import org.eclipse.paho.client.mqttv3.MqttConnectOptions;
import org.eclipse.paho.client.mqttv3.MqttException;
import org.eclipse.paho.client.mqttv3.MqttMessage;
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

@Component
public class MqttConnectionManager {
    private static final Logger log = LoggerFactory.getLogger(MqttConnectionManager.class);

    private final MqttProperties properties;
    private final MqttConnectOptions connectOptions;
    private final String clientId;

    private volatile MqttClient client;
    private volatile String lastError;
    private volatile Instant lastConnectedAt;
    private final Object lock = new Object();

    public MqttConnectionManager(MqttProperties properties, MqttConnectOptions connectOptions) {
        this.properties = properties;
        this.connectOptions = connectOptions;
        this.clientId = properties.getClientIdPrefix() + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    public void connect(MqttCallbackExtended callback) {
        if (!properties.isEnabled()) {
            return;
        }
        synchronized (lock) {
            try {
                if (client == null) {
                    client = new MqttClient(properties.getBrokerUrl(), clientId, new MemoryPersistence());
                    client.setCallback(callback);
                }
                if (!client.isConnected()) {
                    log.info("Đang kết nối MQTT Broker {} (clientId={})...", properties.getBrokerUrl(), clientId);
                    client.connect(connectOptions);
                    lastConnectedAt = Instant.now();
                    lastError = null;
                    log.info("Đã kết nối HiveMQ Broker thành công");
                }
            } catch (Exception e) {
                lastError = e.getMessage();
                log.warn("Không thể kết nối MQTT Broker ({}): {}. Backend vẫn tiếp tục hoạt động và sẽ tự thử lại.",
                        properties.getBrokerUrl(), e.getMessage());
            }
        }
    }

    public void subscribe(String[] topicFilters, int[] qos) throws MqttException {
        MqttClient c = this.client;
        if (c == null || !c.isConnected()) {
            throw new MqttException(MqttException.REASON_CODE_CLIENT_NOT_CONNECTED);
        }
        c.subscribe(topicFilters, qos);
        lastConnectedAt = Instant.now();
        lastError = null;
    }

    public void publish(String topic, String payload, int qos, boolean retained) throws MqttException {
        MqttClient c = this.client;
        if (c == null || !c.isConnected()) {
            throw new MqttException(MqttException.REASON_CODE_CLIENT_NOT_CONNECTED);
        }
        MqttMessage msg = new MqttMessage(payload.getBytes(StandardCharsets.UTF_8));
        msg.setQos(qos);
        msg.setRetained(retained);
        c.publish(topic, msg);
    }

    public boolean isConnected() {
        MqttClient c = this.client;
        return properties.isEnabled() && c != null && c.isConnected();
    }

    public void markConnectionLost(String reason) {
        this.lastError = reason;
    }

    public void markConnected() {
        this.lastConnectedAt = Instant.now();
        this.lastError = null;
    }

    public String getClientId() { return clientId; }
    public String getLastError() { return lastError; }
    public Instant getLastConnectedAt() { return lastConnectedAt; }

    @PreDestroy
    public void shutdown() {
        synchronized (lock) {
            if (client != null) {
                try {
                    if (client.isConnected()) {
                        client.disconnectForcibly(1000);
                    }
                    client.close();
                } catch (Exception e) {
                    log.debug("Lỗi đóng MQTT client khi tắt server: {}", e.getMessage());
                }
            }
        }
    }
}
