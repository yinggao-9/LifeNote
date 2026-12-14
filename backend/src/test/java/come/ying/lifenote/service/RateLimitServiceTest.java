package come.ying.lifenote.service;

import come.ying.lifenote.exception.BusinessException;
import org.junit.jupiter.api.Test;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * The per-user per-minute AI budget (proposal 2.6): sliding window, separate
 * buckets per user, and 0 turning the check off (the test profile uses that).
 */
class RateLimitServiceTest {

    private final AtomicLong clock = new AtomicLong(1_000_000L);
    private final UUID user = UUID.randomUUID();

    private RateLimitService limiter(int perMinute) {
        return new RateLimitService(perMinute, clock::get);
    }

    @Test
    void allowsRequestsUpToTheBudget() {
        RateLimitService limiter = limiter(3);
        assertDoesNotThrow(() -> {
            limiter.checkAiRequest(user);
            limiter.checkAiRequest(user);
            limiter.checkAiRequest(user);
        });
    }

    @Test
    void rejectsTheRequestPastTheBudget() {
        RateLimitService limiter = limiter(1);
        limiter.checkAiRequest(user);

        BusinessException e =
                assertThrows(BusinessException.class, () -> limiter.checkAiRequest(user));

        assertEquals(1110, e.getCode().intValue());
    }

    @Test
    void oldRequestsLeaveTheWindow() {
        RateLimitService limiter = limiter(2);
        limiter.checkAiRequest(user);
        limiter.checkAiRequest(user);
        assertThrows(BusinessException.class, () -> limiter.checkAiRequest(user));

        clock.addAndGet(61_000L);

        assertDoesNotThrow(() -> {
            limiter.checkAiRequest(user);
            limiter.checkAiRequest(user);
        });
    }

    @Test
    void budgetsArePerUser() {
        RateLimitService limiter = limiter(1);
        limiter.checkAiRequest(user);

        assertDoesNotThrow(() -> limiter.checkAiRequest(UUID.randomUUID()));
        assertThrows(BusinessException.class, () -> limiter.checkAiRequest(user));
    }

    @Test
    void zeroDisablesTheLimit() {
        RateLimitService limiter = limiter(0);
        for (int i = 0; i < 50; i++) {
            limiter.checkAiRequest(user);
        }
    }
}
