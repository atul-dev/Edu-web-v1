import "server-only";
import type { z } from "zod";
import { config } from "@/lib/config";

/**
 * Vendor-neutral interface for the single structured-output call shape Pulse
 * needs. Implementations live in ./anthropic.ts and ./openai.ts.
 */
export interface JsonGenerationRequest<T> {
  /** Name used by providers that require a schema name. */
  schemaName: string;
  system: string;
  user: string;
  /** JSON Schema sent to the provider for constrained decoding. */
  jsonSchema: Record<string, unknown>;
  /** Runtime validation applied to whatever the model returns. */
  validator: z.ZodType<T>;
  maxTokens: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface LlmProvider {
  readonly name: "anthropic" | "openai";
  readonly model: string;
  generateJson<T>(req: JsonGenerationRequest<T>): Promise<T>;
}

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmError";
  }
}

let override: LlmProvider | null | undefined;

/** Test hook: force a specific provider (or null for "no LLM configured"). */
export function setLlmProviderForTesting(provider: LlmProvider | null | undefined): void {
  override = provider;
}

export async function getLlmProvider(): Promise<LlmProvider | null> {
  if (override !== undefined) return override;
  const name = config.llmProvider;
  if (name === "anthropic") {
    const { AnthropicProvider } = await import("./anthropic");
    return new AnthropicProvider(config.keys.anthropic!, config.models.anthropic);
  }
  if (name === "openai") {
    const { OpenAIProvider } = await import("./openai");
    return new OpenAIProvider(config.keys.openai!, config.models.openai);
  }
  return null;
}

/** Parses JSON text from a model and validates it. */
export function parseModelJson<T>(text: string, validator: z.ZodType<T>): T {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) throw new LlmError("The AI model returned malformed output.");
    try {
      data = JSON.parse(text.slice(start, end + 1));
    } catch {
      throw new LlmError("The AI model returned malformed output.");
    }
  }
  const parsed = validator.safeParse(data);
  if (!parsed.success) throw new LlmError("The AI model returned output in an unexpected format.");
  return parsed.data;
}
