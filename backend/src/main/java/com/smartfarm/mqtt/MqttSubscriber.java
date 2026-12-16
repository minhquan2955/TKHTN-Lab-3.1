package com.smartfarm.mqtt;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class MqttSubscriber implements ApplicationListener<ApplicationReadyEvent> {
    private final MqttConnectionManager connectionManager;
    private final MqttMessageHandler messageHandler;
    private final MqttProperties properties;

    public MqttSubscriber(
            MqttConnectionManager connectionManager,
            MqttMessageHandler messageHandler,
            MqttProperties properties) {
        this.connectionManager = connectionManager;
        this.messageHandler = messageHandler;
        this.properties = properties;
    }

    @Override
    public void onApplicationEvent(ApplicationReadyEvent event) {
        if (properties.isEnabled()) {
            connectionManager.connect(messageHandler);
        }
    }

    @Scheduled(fixedDelay = 10000, initialDelay = 10000)
    public void ensureConnected() {
        if (properties.isEnabled() && !connectionManager.isConnected()) {
            connectionManager.connect(messageHandler);
        }
    }
}
