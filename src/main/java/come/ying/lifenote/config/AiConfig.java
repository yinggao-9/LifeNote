package come.ying.lifenote.config;

import com.openai.client.OpenAIClient;
import com.openai.client.OpenAIClientImpl;
import com.openai.core.ClientOptions;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.http.okhttp.SpringAiOpenAiHttpClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The two LLM providers, side by side. GPT rides the OpenAI starter's
 * auto-configured model. DeepSeek is wired by hand through its
 * OpenAI-compatible endpoint: the dedicated DeepSeek module only carries
 * plain text (its message content is a String), which silently dropped
 * uploaded images - the OpenAI-compatible client sends them as base64
 * image_url parts exactly like the DeepSeek docs describe.
 */
@Configuration
public class AiConfig {

    /**
     * Only registered when a real OpenAI key is configured. The placeholder
     * default in application.yml must not create the bean, otherwise every
     * call burns a failing attempt before falling back to the other provider.
     * Set OPENAI_API_KEY to bring GPT back.
     */
    @Bean("gpt")
    @ConditionalOnExpression("'${spring.ai.openai.api-key:}'.length() > 0 "
            + "&& '${spring.ai.openai.api-key:}' != 'sk-placeholder'")
    public LlmClient gpt(@Qualifier("openAiChatModel") ChatModel openAiChatModel,
                         @Value("${spring.ai.openai.chat.options.model:gpt-4o-mini}") String modelName) {
        return new LlmClient("gpt", modelName, ChatClient.builder(openAiChatModel).build());
    }

    /** DeepSeek via the OpenAI-compatible API; "deepseek-flash" is the vision-capable model. */
    @Bean("deepseek")
    @ConditionalOnExpression("'${spring.ai.deepseek.api-key:}'.length() > 0")
    public LlmClient deepseek(@Value("${spring.ai.deepseek.api-key:}") String apiKey,
                              @Value("${spring.ai.deepseek.base-url:https://api.deepseek.com}") String baseUrl,
                              @Value("${spring.ai.deepseek.chat.options.model:deepseek-flash}") String modelName) {
        OpenAIClient client = new OpenAIClientImpl(ClientOptions.Companion.builder()
                .baseUrl(baseUrl)
                .apiKey(apiKey)
                .httpClient(SpringAiOpenAiHttpClient.builder().build())
                .build());

        OpenAiChatOptions options = OpenAiChatOptions.builder()
                .model(modelName)
                .temperature(0.7)
                .maxTokens(3000)
                .build();

        ChatModel model = OpenAiChatModel.builder()
                .openAiClient(client)
                .openAiClientAsync(client.async())
                .options(options)
                .build();
        return new LlmClient("deepseek", modelName, ChatClient.builder(model).build());
    }
}
