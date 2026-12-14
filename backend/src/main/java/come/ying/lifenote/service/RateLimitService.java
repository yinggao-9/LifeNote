package come.ying.lifenote.service;

import come.ying.lifenote.common.enums.ErrorCode;
import come.ying.lifenote.exception.BusinessException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * Per-user sliding-window rate limit for AI calls (proposal 2.6: the AI
 * request rate is limited on top of the upload size and text length caps).
 * The window is one minute and the budget is configurable; 0 disables the
 * check entirely (the test profile runs unlimited).
 */
@Service
public class RateLimitService {

    private static final long WINDOW_MS = 60_000L;

    private final int maxPerMinute;
    private final LongSupplier nowMillis;
    private final Map<UUID, Deque<Long>> windows = new ConcurrentHashMap<>();

    @Autowired
    public RateLimitService(@Value("${app.ai.rate-limit-per-minute:10}") int maxPerMinute) {
        this(maxPerMinute, System::currentTimeMillis);
    }

    RateLimitService(int maxPerMinute, LongSupplier nowMillis) {
        this.maxPerMinute = maxPerMinute;
        this.nowMillis = nowMillis;
    }

    /**
     * Consumes one AI request slot for the user. Throws 1110 when the budget
     * for the current minute is already spent.
     */
    public void checkAiRequest(UUID userId) {
        if (maxPerMinute <= 0) {
            return;
        }
        long now = nowMillis.getAsLong();
        Deque<Long> window = windows.computeIfAbsent(userId, key -> new ArrayDeque<>());
        synchronized (window) {
            while (!window.isEmpty() && window.peekFirst() <= now - WINDOW_MS) {
                window.pollFirst();
            }
            if (window.size() >= maxPerMinute) {
                throw new BusinessException(ErrorCode.AI_RATE_LIMITED);
            }
            window.addLast(now);
        }
    }
}
