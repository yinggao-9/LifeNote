package come.ying.lifenote.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import come.ying.lifenote.dto.request.PushSubscribeRequest;
import come.ying.lifenote.entity.PushSubscription;
import come.ying.lifenote.entity.Reminder;
import come.ying.lifenote.repository.PushSubscriptionRepository;
import lombok.extern.slf4j.Slf4j;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.Security;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Best-effort Web Push channel for reminders plus subscription management.
 * Every guard is a silent skip: push not configured, no subscription, send
 * failure - the in-app reminder already exists either way. A subscription
 * the push service reports as gone (404/410) is deleted right away.
 */
@Slf4j
@Service
public class WebPushService {

    private final PushSubscriptionRepository repository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private final String vapidPublicKey;
    private final String vapidPrivateKey;
    private final String subject;

    private nl.martijndwars.webpush.PushService pushService;

    static {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    public WebPushService(PushSubscriptionRepository repository,
                          @Value("${app.push.vapid-public-key:}") String vapidPublicKey,
                          @Value("${app.push.vapid-private-key:}") String vapidPrivateKey,
                          @Value("${app.push.subject:mailto:lifenote@localhost}") String subject) {
        this.repository = repository;
        this.vapidPublicKey = vapidPublicKey;
        this.vapidPrivateKey = vapidPrivateKey;
        this.subject = subject;
    }

    /** Push runs only when a VAPID key pair is configured. */
    public boolean isEnabled() {
        return vapidPublicKey != null && !vapidPublicKey.isBlank()
                && vapidPrivateKey != null && !vapidPrivateKey.isBlank();
    }

    /** The VAPID public key the browser needs for subscribe(); null when push is off. */
    public String publicKey() {
        return isEnabled() ? vapidPublicKey : null;
    }

    // ---------- subscriptions ----------

    /** Upserts by endpoint so re-subscribing the same device never duplicates a row. */
    public void subscribe(UUID userId, PushSubscribeRequest request) {
        PushSubscription row = repository.findByEndpoint(request.getEndpoint())
                .orElseGet(PushSubscription::new);
        row.setUserId(userId);
        row.setEndpoint(request.getEndpoint());
        row.setP256dh(request.getKeys().getP256dh());
        row.setAuth(request.getKeys().getAuth());
        repository.save(row);
    }

    public void unsubscribe(UUID userId, String endpoint) {
        repository.findByEndpoint(endpoint)
                .filter(row -> userId.equals(row.getUserId()))
                .ifPresent(repository::delete);
    }

    // ---------- sending ----------

    /** Sends one reminder to every subscription of its owner. */
    public void send(Reminder reminder) {
        if (!isEnabled()) {
            return;
        }
        List<PushSubscription> subscriptions = repository.findByUserId(reminder.getUserId());
        if (subscriptions.isEmpty()) {
            return;
        }
        String payload;
        try {
            payload = payloadFor(reminder);
        } catch (Exception e) {
            log.warn("push payload for reminder {} failed: {}", reminder.getId(), e.getMessage());
            return;
        }
        for (PushSubscription subscription : subscriptions) {
            try {
                nl.martijndwars.webpush.Notification notification =
                        new nl.martijndwars.webpush.Notification(toWebPush(subscription), payload);
                org.apache.http.HttpResponse response = pushService().send(notification);
                int status = response.getStatusLine().getStatusCode();
                if (status == 404 || status == 410) {
                    // the browser dropped this subscription; stop pushing to it
                    repository.delete(subscription);
                    log.info("removed expired push subscription {}", subscription.getId());
                } else if (status >= 400) {
                    log.warn("push endpoint returned {} for subscription {}", status, subscription.getId());
                }
            } catch (Exception e) {
                // never let a push problem break reminder generation
                log.warn("push to subscription {} failed: {}", subscription.getId(), e.getMessage());
            }
        }
    }

    // ---------- helpers ----------

    private synchronized nl.martijndwars.webpush.PushService pushService() throws Exception {
        if (pushService == null) {
            pushService = new nl.martijndwars.webpush.PushService(
                    vapidPublicKey, vapidPrivateKey, subject);
        }
        return pushService;
    }

    private static nl.martijndwars.webpush.Subscription toWebPush(PushSubscription row) {
        return new nl.martijndwars.webpush.Subscription(
                row.getEndpoint(),
                new nl.martijndwars.webpush.Subscription.Keys(row.getP256dh(), row.getAuth()));
    }

    private String payloadFor(Reminder reminder) throws Exception {
        Map<String, String> payload = new LinkedHashMap<>();
        payload.put("title", reminder.getTitle());
        payload.put("body", reminder.getBody());
        // deadline reminders deep-link into the task sheet, digests open home
        payload.put("url", reminder.getTaskId() != null ? "/?task=" + reminder.getTaskId() : "/");
        return objectMapper.writeValueAsString(payload);
    }
}
