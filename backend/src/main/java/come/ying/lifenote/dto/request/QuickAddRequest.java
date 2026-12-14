package come.ying.lifenote.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class QuickAddRequest {
    @NotBlank(message = "text must not be blank")
    @Size(max = 500, message = "text must be shorter than 500 characters")
    private String text;

    /**
     * Client-local date (yyyy-MM-dd) used as the "today" reference when parsing
     * relative dates ("tomorrow", "next Friday"). Optional; unparseable values
     * fall back to the server's current date.
     */
    private String clientDate;
}
