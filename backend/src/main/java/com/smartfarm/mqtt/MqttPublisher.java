package com.smartfarm.mqtt;

import org.eclipse.paho.client.mqttv3.MqttException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class MqttPublisher {
    private static final Logger log = LoggerFactory.getLogger(MqttPublisher.class);

    private final MqttConnectionManager connectionManager;
    private final MqttProperties properties;

    public MqttPublisher(MqttConnectionManager connectionManager, MqttProperties properties) {
        this.connectionManager = connectionManager;
        this.properties = properties;
    }

    public void publish(String topic, String payload, boolean retained) throws MqttException {
        if (!properties.isEnabled()) {
            throw new IllegalStateException("MQTT đang bị tắt trong cấu hình");
        }
        connectionManager.publish(topic, payload, properties.getQos(), retained);
        log.debug("Đã publish MQTT topic={} retained={}", topic, retained);
    }
}
