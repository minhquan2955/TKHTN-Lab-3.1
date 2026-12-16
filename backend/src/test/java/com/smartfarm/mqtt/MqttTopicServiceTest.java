package com.smartfarm.mqtt;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MqttTopicServiceTest {

    private MqttTopicService createService() {
        MqttProperties props = new MqttProperties();
        props.setNamespace("sf-lab31-9f4k2m");
        return new MqttTopicService(props);
    }

    @Test
    void parsesValidTopicsCorrectly() {
        MqttTopicService service = createService();

        var tel = service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/telemetry");
        assertThat(tel).isPresent();
        assertThat(tel.get().kind()).isEqualTo(MqttTopicService.TopicKind.TELEMETRY);
        assertThat(tel.get().deviceCode()).isEqualTo("esp32-farm-01");

        var rpc = service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/response/cmd-abc123");
        assertThat(rpc).isPresent();
        assertThat(rpc.get().kind()).isEqualTo(MqttTopicService.TopicKind.RPC_RESPONSE);
        assertThat(rpc.get().requestId()).isEqualTo("cmd-abc123");

        var status = service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/status");
        assertThat(status).isPresent();
        assertThat(status.get().kind()).isEqualTo(MqttTopicService.TopicKind.STATUS);

        var alarm = service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/alarm");
        assertThat(alarm).isPresent();
        assertThat(alarm.get().kind()).isEqualTo(MqttTopicService.TopicKind.ALARM);
    }

    @Test
    void rejectsWrongNamespaceOrInvalidIds() {
        MqttTopicService service = createService();

        assertThat(service.parseIncomingTopic("smartfarm/wrong-ns/esp32-farm-01/telemetry")).isEmpty();
        assertThat(service.parseIncomingTopic("v1/devices/me/telemetry")).isEmpty();
        assertThat(service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32$bad/telemetry")).isEmpty();
        assertThat(service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/response/bad$id")).isEmpty();
        assertThat(service.parseIncomingTopic("smartfarm/sf-lab31-9f4k2m/esp32-farm-01/rpc/request/cmd-1")).isEmpty();
    }
}
