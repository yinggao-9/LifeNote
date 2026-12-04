package come.ying.lifenote.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PushUnsubscribeRequest {

    @NotBlank(message = "must not be blank")
    private String endpoint;
}
