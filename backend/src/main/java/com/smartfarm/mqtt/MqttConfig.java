package com.smartfarm.mqtt;

import org.eclipse.paho.client.mqttv3.MqttConnectOptions;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

@Configuration
public class MqttConfig {

    @Bean
    public MqttConnectOptions mqttConnectOptions(MqttProperties props) {
        MqttConnectOptions options = new MqttConnectOptions();
        options.setCleanSession(true);
        options.setAutomaticReconnect(true);
        options.setKeepAliveInterval(props.getKeepAliveSeconds());
        options.setConnectionTimeout(props.getConnectionTimeoutSeconds());
        options.setMqttVersion(MqttConnectOptions.MQTT_VERSION_3_1_1);
        if (props.getUsername() != null && !props.getUsername().isBlank()) {
            options.setUserName(props.getUsername());
            options.setPassword(props.getPassword() != null
                    ? props.getPassword().toCharArray()
                    : new char[0]);
        }
        return options;
    }

    @Bean(name = "mqttMessageExecutor")
    public Executor mqttMessageExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(256);
        executor.setThreadNamePrefix("mqtt-worker-");
        executor.initialize();
        return executor;
    }
}
