package com.smartfarm.service;

import com.smartfarm.dto.CommandResponse;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class PendingCommandRegistry {
    private final Map<String, CompletableFuture<CommandResponse>> pending = new ConcurrentHashMap<>();

    public CompletableFuture<CommandResponse> register(String requestId) {
        CompletableFuture<CommandResponse> future = new CompletableFuture<>();
        pending.put(requestId, future);
        return future;
    }

    public void complete(String requestId, CommandResponse response) {
        CompletableFuture<CommandResponse> future = pending.remove(requestId);
        if (future != null) {
            future.complete(response);
        }
    }

    public void cancel(String requestId) {
        CompletableFuture<CommandResponse> future = pending.remove(requestId);
        if (future != null) {
            future.cancel(false);
        }
    }

    public boolean isPending(String requestId) {
        return pending.containsKey(requestId);
    }

    public int activeCount() {
        return pending.size();
    }
}
