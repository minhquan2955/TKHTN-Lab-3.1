package com.smartfarm.mqtt;

import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

@Component("mqtt")
public class MqttHealthIndicator implements HealthIndicator {
    private final MqttConnectionManager connectionManager;
    private final MqttProperties properties;

    public MqttHealthIndicator(MqttConnectionManager connectionManager, MqttProperties properties) {
        this.connectionManager = connectionManager;
        this.properties = properties;
    }

    @Override
    public Health health() {
        if (!properties.isEnabled()) {
            return Health.up()
                    .withDetail("enabled", false)
                    .withDetail("brokerUrl", properties.getBrokerUrl())
                    .build();
        }
        boolean connected = connectionManager.isConnected();
        Health.Builder builder = connected ? Health.up() : Health.down();
        builder.withDetail("brokerUrl", properties.getBrokerUrl())
                .withDetail("namespace", properties.getNamespace())
                .withDetail("clientId", connectionManager.getClientId());
        if (connectionManager.getLastConnectedAt() != null) {
            builder.withDetail("lastConnectedAt", connectionManager.getLastConnectedAt().toString());
        }
        if (connectionManager.getLastError() != null) {
            builder.withDetail("lastError", connectionManager.getLastError());
        }
        return builder.build();
    }
}
