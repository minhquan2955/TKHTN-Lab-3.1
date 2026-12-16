package com.smartfarm.mqtt;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartfarm.service.CommandService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class RpcResponseHandler {
    private static final Logger log = LoggerFactory.getLogger(RpcResponseHandler.class);
    private final CommandService commandService;

    public RpcResponseHandler(CommandService commandService) {
        this.commandService = commandService;
    }

    public void handle(String deviceCode, String requestId, JsonNode payload) {
        if (!payload.isObject()) {
            log.warn("RPC response không phải JSON Object cho device={} requestId={}", deviceCode, requestId);
            return;
        }
        commandService.handleRpcResponse(deviceCode, requestId, payload);
    }
}
