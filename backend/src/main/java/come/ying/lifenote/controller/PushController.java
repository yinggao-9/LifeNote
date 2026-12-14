package come.ying.lifenote.controller;

import come.ying.lifenote.common.ApiResponse.ApiResponse;
import come.ying.lifenote.common.utils.BaseContext;
import come.ying.lifenote.dto.request.PushSubscribeRequest;
import come.ying.lifenote.dto.request.PushUnsubscribeRequest;
import come.ying.lifenote.service.WebPushService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** Web Push setup: the VAPID public key plus device subscription management. */
@Slf4j
@RestController
public class PushController {

    private final WebPushService webPushService;

    public PushController(WebPushService webPushService) {
        this.webPushService = webPushService;
    }

    /** Data is the VAPID public key, or null when push is not configured. */
    @GetMapping("/api/push/vapid-public-key")
    public ApiResponse<String> publicKey() {
        return ApiResponse.success(webPushService.publicKey());
    }

    @PostMapping("/api/push/subscribe")
    public ApiResponse<Void> subscribe(@RequestBody @Valid PushSubscribeRequest request) {
        UUID userId = BaseContext.getCurrentId();
        log.info("push subscribe, userId={}", userId);
        webPushService.subscribe(userId, request);
        return ApiResponse.success();
    }

    @PostMapping("/api/push/unsubscribe")
    public ApiResponse<Void> unsubscribe(@RequestBody @Valid PushUnsubscribeRequest request) {
        UUID userId = BaseContext.getCurrentId();
        log.info("push unsubscribe, userId={}", userId);
        webPushService.unsubscribe(userId, request.getEndpoint());
        return ApiResponse.success();
    }
}
