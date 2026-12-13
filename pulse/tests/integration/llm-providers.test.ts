import { describe, expect, it, vi } from "vitest";
import { AnthropicProvider } from "@/lib/ai/anthropic";
import { OpenAIProvider } from "@/lib/ai/openai";
import { analysisOutputSchema } from "@/lib/validation/schemas";
import { ANALYSIS_JSON_SCHEMA } from "@/lib/ai/result-analyzer";

const output = { items: [{ id: "a", relevance: 7, spam: false, summary: "People discuss A." }], trending: { bullets: ["One"], insufficient_evidence: false } };

function req() {
  return { schemaName: "result_analysis", system: "sys", user: "user", jsonSchema: ANALYSIS_JSON_SCHEMA, validator: analysisOutputSchema, maxTokens: 1000, timeoutMs: 5000 };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "request-id": "req_1" } });
}

describe("AnthropicProvider", () => {
  it("sends a structured-output request and parses the JSON text", async () => {
    const fetchMock = vi.fn(async () =>
      json({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: JSON.stringify(output) }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new AnthropicProvider("sk-ant-test", "claude-opus-5-5").generateJson(req());
    expect(result).toEqual(output);
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(call[1].body as string);
    expect(body).toMatchObject({ model: "claude-opus-5-5", output_config: { effort: "low", format: { type: "json_schema" } }, fallbacks: "default" });
  });

  it("maps refusals and auth errors to safe messages", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: "refusal", usage: { input_tokens: 1, output_tokens: 0 } })));
    await expect(new AnthropicProvider("k", "m").generateJson(req())).rejects.toThrow(/declined/);
    vi.stubGlobal("fetch", vi.fn(async () => json({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }, 401)));
    await expect(new AnthropicProvider("k", "m").generateJson(req())).rejects.toThrow("The Anthropic API key was rejected.");
  });

  it("rejects output that does not match the schema", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: '{"items":"nope"}' }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } })));
    await expect(new AnthropicProvider("k", "m").generateJson(req())).rejects.toThrow(/unexpected format/);
  });
});

describe("OpenAIProvider", () => {
  it("uses json_schema response_format and parses content", async () => {
    const fetchMock = vi.fn(async () =>
      json({ id: "c1", object: "chat.completion", created: 1, model: "gpt", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(output), refusal: null } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new OpenAIProvider("sk-test", "gpt-5-mini").generateJson(req());
    expect(result).toEqual(output);
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(call[1].body as string);
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { name: "result_analysis", strict: true } });
  });
});
