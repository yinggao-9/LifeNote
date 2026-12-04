package come.ying.lifenote.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * The PushSubscription JSON produced by the browser's
 * pushManager.subscribe(), kept verbatim.
 */
@Data
public class PushSubscribeRequest {

    @NotBlank(message = "must not be blank")
    private String endpoint;

    @NotNull(message = "must not be null")
    @Valid
    private Keys keys;

    @Data
    public static class Keys {

        @NotBlank(message = "must not be blank")
        private String p256dh;

        @NotBlank(message = "must not be blank")
        private String auth;
    }
}
