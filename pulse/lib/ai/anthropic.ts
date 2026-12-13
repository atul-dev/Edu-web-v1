import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { LlmError, parseModelJson, type JsonGenerationRequest, type LlmProvider } from "./provider";

type Effort = "low" | "medium" | "high";

function effortFromEnv(): Effort {
  const v = process.env.AI_EFFORT?.trim().toLowerCase();
  return v === "medium" || v === "high" ? v : "low";
}

/**
 * Claude via the official Anthropic SDK, using structured outputs
 * (output_config.format) so responses are schema-constrained JSON.
 * Server-side refusal fallbacks are enabled so a declined request is retried
 * on a fallback model within the same call.
 */
export class AnthropicProvider implements LlmProvider {
  readonly name = "anthropic" as const;
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    readonly model: string,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 1 });
  }

  async generateJson<T>(req: JsonGenerationRequest<T>): Promise<T> {
    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await this.client.beta.messages.create(
        {
          model: this.model,
          max_tokens: req.maxTokens,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: req.system,
          messages: [{ role: "user", content: req.user }],
          output_config: {
            effort: effortFromEnv(),
            format: { type: "json_schema", schema: req.jsonSchema },
          },
        },
        { signal: req.signal, timeout: req.timeoutMs },
      );
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        throw new LlmError("The Anthropic API key was rejected.");
      }
      if (err instanceof Anthropic.RateLimitError) {
        throw new LlmError("The Anthropic API rate limit was reached.");
      }
      if (err instanceof Anthropic.APIConnectionTimeoutError) {
        throw new LlmError("The AI model did not respond in time.");
      }
      if (err instanceof Anthropic.APIUserAbortError) {
        throw new LlmError("The AI request was cancelled.");
      }
      if (err instanceof Anthropic.APIError) {
        throw new LlmError(`The Anthropic API returned an error${err.status ? ` (HTTP ${err.status})` : ""}.`);
      }
      throw new LlmError("The AI model could not be reached.");
    }

    if (response.stop_reason === "refusal") {
      throw new LlmError("The AI model declined to process this request.");
    }
    if (response.stop_reason === "max_tokens") {
      throw new LlmError("The AI model's response was cut off.");
    }
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return parseModelJson(text, req.validator);
  }
}
