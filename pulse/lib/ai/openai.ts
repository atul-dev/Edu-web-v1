import "server-only";
import OpenAI from "openai";
import { LlmError, parseModelJson, type JsonGenerationRequest, type LlmProvider } from "./provider";

/** OpenAI via the official SDK, using Chat Completions Structured Outputs. */
export class OpenAIProvider implements LlmProvider {
  readonly name = "openai" as const;
  private readonly client: OpenAI;

  constructor(
    apiKey: string,
    readonly model: string,
  ) {
    this.client = new OpenAI({ apiKey, maxRetries: 1 });
  }

  async generateJson<T>(req: JsonGenerationRequest<T>): Promise<T> {
    let text: string | null | undefined;
    try {
      const completion = await this.client.chat.completions.create(
        {
          model: this.model,
          max_completion_tokens: req.maxTokens,
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: req.user },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: req.schemaName, schema: req.jsonSchema, strict: true },
          },
        },
        { signal: req.signal, timeout: req.timeoutMs },
      );
      const choice = completion.choices[0];
      if (choice?.message?.refusal) throw new LlmError("The AI model declined to process this request.");
      if (choice?.finish_reason === "length") throw new LlmError("The AI model's response was cut off.");
      text = choice?.message?.content;
    } catch (err) {
      if (err instanceof LlmError) throw err;
      if (err instanceof OpenAI.AuthenticationError || err instanceof OpenAI.PermissionDeniedError) {
        throw new LlmError("The OpenAI API key was rejected.");
      }
      if (err instanceof OpenAI.RateLimitError) throw new LlmError("The OpenAI API rate limit was reached.");
      if (err instanceof OpenAI.APIConnectionTimeoutError) throw new LlmError("The AI model did not respond in time.");
      if (err instanceof OpenAI.APIUserAbortError) throw new LlmError("The AI request was cancelled.");
      if (err instanceof OpenAI.APIError) {
        throw new LlmError(`The OpenAI API returned an error${err.status ? ` (HTTP ${err.status})` : ""}.`);
      }
      throw new LlmError("The AI model could not be reached.");
    }
    if (!text) throw new LlmError("The AI model returned an empty response.");
    return parseModelJson(text, req.validator);
  }
}
