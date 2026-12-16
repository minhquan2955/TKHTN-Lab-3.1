package com.smartfarm.security;

import com.smartfarm.exception.RateLimitExceededException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class LoginRateLimitService {
    private final int maxAttempts;
    private final long windowSeconds;
    private final Map<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

    public LoginRateLimitService(
            @Value("${app.security.rate-limit.max-attempts:5}") int maxAttempts,
            @Value("${app.security.rate-limit.window-seconds:300}") long windowSeconds) {
        this.maxAttempts = maxAttempts;
        this.windowSeconds = windowSeconds;
    }

    public void checkAllowed(String key) {
        Deque<Instant> queue = attempts.get(key);
        if (queue == null) {
            return;
        }
        Instant cutoff = Instant.now().minusSeconds(windowSeconds);
        synchronized (queue) {
            while (!queue.isEmpty() && queue.peekFirst().isBefore(cutoff)) {
                queue.pollFirst();
            }
            if (queue.size() >= maxAttempts) {
                throw new RateLimitExceededException(
                        "Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau ít phút.");
            }
        }
    }

    public void recordFailure(String key) {
        Deque<Instant> queue = attempts.computeIfAbsent(key, k -> new ArrayDeque<>());
        Instant now = Instant.now();
        Instant cutoff = now.minusSeconds(windowSeconds);
        synchronized (queue) {
            while (!queue.isEmpty() && queue.peekFirst().isBefore(cutoff)) {
                queue.pollFirst();
            }
            queue.addLast(now);
        }
    }

    public void reset(String key) {
        attempts.remove(key);
    }
}
