import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBudgetLimiter, getRequestLimiter, handleSearchRequest } from "@/lib/api/search-handler";
import { setCacheForTesting, MemoryCache } from "@/lib/cache/cache";
import { setLlmProviderForTesting } from "@/lib/ai/provider";
import { GET as health } from "@/app/api/health/route";
import { POST as expand } from "@/app/api/search/expand/route";
import type { SearchStreamEvent } from "@/lib/types/search";
import { jsonResponse } from "../support/fixtures";

vi.mock("next/server", () => ({ connection: async () => {} }));

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/search", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "1.2.3.4", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function events(res: Response): Promise<SearchStreamEvent[]> {
  const text = await res.text();
  return text.trim().split("\n").map((l) => JSON.parse(l));
}

describe("POST /api/search handler", () => {
  beforeEach(() => {
    getRequestLimiter().reset();
    getBudgetLimiter().reset();
    setCacheForTesting(new MemoryCache());
    setLlmProviderForTesting(null);
    for (const k of [
      "XAI_API_KEY",
      "TAVILY_API_KEY",
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "YOUTUBE_API_KEY",
      "TIKTOK_CLIENT_KEY",
      "TIKTOK_CLIENT_SECRET",
      "INSTAGRAM_ACCESS_TOKEN",
      "INSTAGRAM_BUSINESS_ACCOUNT_ID",
    ])
      vi.stubEnv(k, "");
  });
  afterEach(() => {
    setCacheForTesting(undefined);
    setLlmProviderForTesting(undefined);
  });

  it.each([
    [{ topic: "" }, 400],
    [{ topic: "a".repeat(200) }, 400],
    [{ nope: 1 }, 400],
    ["{not json", 400],
  ])("rejects invalid request %j with %i", async (body, status) => {
    const res = await handleSearchRequest(post(body), { bypassCache: false });
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBeTruthy();
  });

  it("rejects non-JSON content types and oversized bodies", async () => {
    const res = await handleSearchRequest(new Request("http://x/api/search", { method: "POST", body: "topic=x", headers: { "content-type": "text/plain" } }), { bypassCache: false });
    expect(res.status).toBe(415);
    const big = await handleSearchRequest(post({ topic: "x", pad: "y".repeat(5000) }), { bypassCache: false });
    expect(big.status).toBe(413);
  });

  it("streams NDJSON events ending in a final response", async () => {
    vi.stubEnv("TAVILY_API_KEY", "tvly-test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: unknown, init?: RequestInit) => {
        const body = JSON.parse(init!.body as string);
        const domain = body.include_domains?.[0];
        if (domain === "instagram.com") return jsonResponse({ results: [{ title: "Reel", url: "https://www.instagram.com/reel/AbCdE12345/", content: "IPL reel", score: 0.5 }], images: [] });
        if (domain === "tiktok.com") return jsonResponse({ results: [{ title: "IPL final edit | TikTok", url: "https://www.tiktok.com/@cricfan/video/7400000000000000001", content: "IPL edit #ipl", score: 0.5 }] });
        if (domain === "facebook.com") return jsonResponse({ results: [{ title: "IPL highlights", url: "https://www.facebook.com/reel/123456789012", content: "IPL highlights reel", score: 0.5 }] });
        return jsonResponse({
          results: Array.from({ length: 9 }, (_, i) => ({ title: `IPL story ${i} ${body.query}`, url: `https://n${i}.com/ipl-${i}-${body.query.length}`, content: "IPL news", score: 0.6, published_date: new Date().toUTCString() })),
          images: [],
        });
      }),
    );
    const res = await handleSearchRequest(post({ topic: "IPL" }), { bypassCache: false });
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    const evs = await events(res);
    const final = evs.at(-1)!;
    expect(final.type).toBe("final");
    if (final.type !== "final") return;
    expect(final.response.providers.map((p) => [p.source, p.state])).toEqual([
      ["x", "unconfigured"],
      ["instagram", "success"],
      ["tiktok", "success"],
      ["youtube", "unconfigured"],
      ["facebook", "success"],
      ["web", "success"],
    ]);
    const tiktok = final.response.results.find((r) => r.source === "tiktok");
    expect(tiktok?.discoveryMethod).toBe("web_index");
    expect(tiktok?.engagement).toEqual({ likes: null, comments: null, shares: null, views: null });
    expect(final.response.results.length).toBeGreaterThan(5);
    expect(final.response.results.some((r) => r.source === "instagram")).toBe(true);
    // No secrets in the payload.
    expect(JSON.stringify(evs)).not.toContain("tvly-test");
  });

  it("rate limits per client", async () => {
    vi.stubEnv("RATE_LIMIT_PER_MINUTE", "2");
    getRequestLimiter().reset();
    // The limiter is created with the configured limit on first use.
    const statuses: number[] = [];
    for (let i = 0; i < 10; i++) {
      const res = await handleSearchRequest(post({ topic: `t${i}` }), { bypassCache: false });
      statuses.push(res.status);
      await res.text();
    }
    expect(statuses).toContain(429);
    const res = await handleSearchRequest(post({ topic: "x" }, { "x-forwarded-for": "9.9.9.9" }), { bypassCache: false });
    expect(res.status).toBe(200);
  });
});

describe("other routes", () => {
  afterEach(() => setLlmProviderForTesting(undefined));

  it("health reports configuration booleans only", async () => {
    vi.stubEnv("XAI_API_KEY", "xai-secret-value");
    vi.stubEnv("TAVILY_API_KEY", "");
    const res = await health();
    const json = await res.json();
    expect(json.providers.x.configured).toBe(true);
    expect(json.providers.web.configured).toBe(false);
    expect(JSON.stringify(json)).not.toContain("xai-secret-value");
  });

  it("expand returns a validated expansion", async () => {
    setLlmProviderForTesting(null);
    setCacheForTesting(new MemoryCache());
    getRequestLimiter().reset();
    const res = await expand(post({ topic: "Sneakers" }, { "x-forwarded-for": "5.5.5.5" }));
    const json = await res.json();
    expect(json.expansion.queries[0]).toBe("Sneakers");
    expect(json.expansion.method).toBe("heuristic");
    const bad = await expand(post({ topic: "" }, { "x-forwarded-for": "5.5.5.5" }));
    expect(bad.status).toBe(400);
  });
});
