import { beforeEach, describe, expect, it, vi } from "vitest";
import { XSearchProvider, parseXaiResponse, XAI_RESPONSES_ENDPOINT } from "@/lib/search/providers/x-provider";
import { WebSearchProvider } from "@/lib/search/providers/web-provider";
import { InstagramSearchProvider } from "@/lib/search/providers/instagram-provider";
import { TAVILY_ENDPOINT } from "@/lib/search/providers/tavily-client";
import type { ProviderContext } from "@/lib/search/providers/types";
import { ProviderError } from "@/lib/utils/http";
import { hoursAgo, jsonResponse, makeExpansion, NOW, snowflakeAt } from "../support/fixtures";

function ctx(overrides: Partial<ProviderContext> = {}): ProviderContext {
  return {
    topic: "AI agents",
    expansion: makeExpansion(),
    extendedWindow: false,
    signal: new AbortController().signal,
    now: NOW,
    maxResults: 15,
    ...overrides,
  };
}

function xaiPayload(posts: unknown[], citations: string[], xSearchCalls = 2) {
  return {
    id: "resp_1",
    output: [
      { type: "custom_tool_call", name: "x_keyword_search" },
      {
        type: "message",
        role: "assistant",
        content: [{ type: "output_text", text: "```json\n" + JSON.stringify({ posts }) + "\n```", annotations: [] }],
      },
    ],
    citations,
    usage: { server_side_tool_usage_details: { x_search_calls: xSearchCalls, x_posts_fetched: 30 } },
  };
}

describe("XSearchProvider", () => {
  beforeEach(() => {
    vi.stubEnv("XAI_API_KEY", "xai-test-key");
  });

  it("calls the xAI Responses API with the x_search tool and maps verified posts", async () => {
    const id1 = snowflakeAt(hoursAgo(3), 1);
    const id2 = snowflakeAt(hoursAgo(20), 2);
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      void init;
      return jsonResponse(
        xaiPayload(
          [
            { url: `https://x.com/dev_one/status/${id1}`, text: "Shipping our new #AIAgents framework today", author_username: "dev_one", author_name: "Dev One", created_at: "1999-01-01", likes: 1200, reposts: 300, replies: 45, views: null },
            { url: `https://twitter.com/dev_two/status/${id2}`, text: "Coding agents compared", author_username: "dev_two", author_name: null, likes: null, reposts: null, replies: null },
          ],
          [`https://x.com/dev_one/status/${id1}`, `https://x.com/dev_two/status/${id2}`],
        ),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const out = await new XSearchProvider().search(ctx());

    // Only 2 posts (< 5) so the provider also tried the 7-day window; that
    // returned nothing better, so the 72h result is kept.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(XAI_RESPONSES_ENDPOINT);
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer xai-test-key");
    const body = JSON.parse(init!.body as string);
    expect(body.tools).toEqual([{ type: "x_search", from_date: "2026-12-10" }]);
    expect(body.include).toEqual(["no_inline_citations"]);

    expect(out.window).toBe("72h");
    expect(out.results).toHaveLength(2);
    expect(out.results[0]).toMatchObject({
      source: "x",
      url: `https://x.com/dev_one/status/${id1}`,
      author: "Dev One",
      authorHandle: "dev_one",
      // Timestamp comes from the Snowflake id, not the model's (wrong) created_at.
      publishedAt: hoursAgo(3),
      engagement: { likes: 1200, shares: 300, comments: 45, views: null },
      discoveryMethod: "x_search_api",
    });
    expect(out.results[1].engagement).toEqual({ likes: null, comments: null, shares: null, views: null });
  });

  it("discards posts that are not among the cited URLs (fabrication guard) and stale posts", async () => {
    const cited = snowflakeAt(hoursAgo(5), 1);
    const invented = snowflakeAt(hoursAgo(6), 2);
    const stale = snowflakeAt(hoursAgo(24 * 30), 3);
    const posts = [
      { url: `https://x.com/a/status/${cited}`, text: "real" },
      { url: `https://x.com/b/status/${invented}`, text: "made up" },
      { url: `https://x.com/c/status/${stale}`, text: "old" },
      { url: "https://example.com/not-x", text: "nope" },
    ];
    // Provide enough cited posts to avoid the 7-day retry.
    const extra = Array.from({ length: 5 }, (_, i) => snowflakeAt(hoursAgo(1 + i), 10 + i));
    const all = [...posts, ...extra.map((id) => ({ url: `https://x.com/z/status/${id}`, text: `post ${id}` }))];
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(xaiPayload(all, [`https://x.com/a/status/${cited}`, `https://x.com/c/status/${stale}`, ...extra.map((id) => `https://x.com/z/status/${id}`)]))));

    const out = await new XSearchProvider().search(ctx());
    const urls = out.results.map((r) => r.url);
    expect(urls).toContain(`https://x.com/a/status/${cited}`);
    expect(urls.some((u) => u.includes(invented))).toBe(false);
    expect(urls.some((u) => u.includes(stale))).toBe(false);
    expect(out.notes.join(" ")).toMatch(/3 post\(s\) were discarded/);
  });

  it("widens to 7 days when the primary window returns few posts", async () => {
    const id = snowflakeAt(hoursAgo(100), 1);
    const id2 = snowflakeAt(hoursAgo(120), 2);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(xaiPayload([], [])))
      .mockResolvedValueOnce(
        jsonResponse(xaiPayload([{ url: `https://x.com/a/status/${id}`, text: "one" }, { url: `https://x.com/a/status/${id2}`, text: "two" }], [`https://x.com/a/status/${id}`, `https://x.com/a/status/${id2}`])),
      );
    vi.stubGlobal("fetch", fetchMock);
    const out = await new XSearchProvider().search(ctx());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).tools[0].from_date).toBe("2026-12-06");
    expect(out.window).toBe("7d");
    expect(out.results).toHaveLength(2);
    expect(out.notes[0]).toMatch(/widened/);
  });

  it("reports auth failures (xAI returns 400 for a bad key) without leaking details", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ code: "invalid-argument", error: "Incorrect API key provided: xai-test-key" }, 400)));
    const err = await new XSearchProvider().search(ctx()).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.code).toBe("auth");
    expect(err.message).not.toContain("xai-test-key");
  });

  it("fails clearly when the model output is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ output: [{ type: "message", content: [{ type: "output_text", text: "Sorry, I cannot." }] }] })));
    await expect(new XSearchProvider().search(ctx())).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("fails when the model did not actually run x_search", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(xaiPayload([], [], 0))));
    await expect(new XSearchProvider().search(ctx())).rejects.toMatchObject({ code: "unavailable" });
  });

  it("is unconfigured without a key", async () => {
    vi.stubEnv("XAI_API_KEY", "");
    const p = new XSearchProvider();
    expect(p.isConfigured()).toBe(false);
    await expect(p.search(ctx())).rejects.toMatchObject({ code: "unconfigured" });
  });

  it("collects citations from annotations and top-level lists", () => {
    const parts = parseXaiResponse({
      output: [{ type: "message", content: [{ type: "output_text", text: "{}", annotations: [{ type: "url_citation", url: "https://x.com/a/status/1" }] }] }],
      citations: ["https://x.com/b/status/2", { url: "https://x.com/c/status/3" }],
    });
    expect(parts.citedUrls).toEqual(["https://x.com/a/status/1", "https://x.com/b/status/2", "https://x.com/c/status/3"]);
  });
});

function tavilyResult(over: Record<string, unknown> = {}) {
  return { title: "AI agents reshape software", url: "https://news.example.com/ai-agents", content: "Coverage of agents", score: 0.8, published_date: "Sun, 13 Dec 2026 08:00:00 GMT", ...over };
}

describe("WebSearchProvider", () => {
  beforeEach(() => vi.stubEnv("TAVILY_API_KEY", "tvly-test"));

  it("queries Tavily news for each expanded query and filters generic/outdated pages", async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(init!.body as string);
      const n = body.query.length;
      return jsonResponse({
        query: body.query,
        results: [
          ...Array.from({ length: 4 }, (_, i) => tavilyResult({ url: `https://site${n}-${i}.com/story-${i}`, title: `Story ${n}-${i}`, images: [`https://img.example.com/${i}.jpg`] })),
          tavilyResult({ url: "https://site.com/", title: "Home page" }),
          tavilyResult({ url: "https://site.com/tag/ai", title: "Tag page" }),
          tavilyResult({ url: "https://old.com/story", title: "Ancient story", published_date: "Mon, 01 Jun 2026 08:00:00 GMT" }),
          { url: "javascript:alert(1)", title: "evil" },
        ],
        images: [],
        response_time: 0.5,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const out = await new WebSearchProvider().search(ctx());
    expect(fetchMock).toHaveBeenCalledTimes(3); // 3 queries, enough results in 24h
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(TAVILY_ENDPOINT);
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer tvly-test");
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({ topic: "news", time_range: "day", include_images: true, search_depth: "basic" });
    expect(out.window).toBe("24h");
    expect(out.results.length).toBe(12);
    expect(out.results.every((r) => r.source === "web" && r.publishedAt && r.domain)).toBe(true);
    expect(out.results.some((r) => r.title === "Home page" || r.title === "Tag page" || r.title === "Ancient story")).toBe(false);
    expect(out.results[0].imageUrl).toMatch(/^https:\/\/img.example.com/);
  });

  it("widens from 24h to 72h to 7 days when results are scarce, transparently", async () => {
    let call = 0;
    const fetchMock = vi.fn(async (_u: unknown, init?: RequestInit) => {
      call++;
      const body = JSON.parse(init!.body as string);
      const results = body.time_range === "week" ? [tavilyResult({ url: `https://wide.com/${call}`, title: `Wide ${call}` })] : [];
      return jsonResponse({ results, images: [] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const out = await new WebSearchProvider().search(ctx());
    const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));
    expect(bodies.some((b) => b.time_range === "day")).toBe(true);
    expect(bodies.some((b) => b.start_date === "2026-12-10")).toBe(true);
    expect(bodies.some((b) => b.time_range === "week" && b.topic === "general")).toBe(true);
    expect(out.window).toBe("7d");
    expect(out.notes[0]).toMatch(/widened to the last 7 days/);
  });

  it("tolerates one failing query and reports it", async () => {
    let n = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        n++;
        if (n === 1) return jsonResponse({ detail: { error: "boom" } }, 500);
        return jsonResponse({ results: Array.from({ length: 5 }, (_, i) => tavilyResult({ url: `https://ok${n}.com/${i}`, title: `ok ${n} ${i}` })), images: [] });
      }),
    );
    const out = await new WebSearchProvider().search(ctx());
    expect(out.results.length).toBeGreaterThan(0);
    expect(out.notes.join(" ")).toMatch(/1 of the web queries failed/);
  });

  it("maps rate limits and quota errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ detail: { error: "limit" } }, 432)));
    await expect(new WebSearchProvider().search(ctx())).rejects.toMatchObject({ code: "rate_limit" });
  });
});

describe("InstagramSearchProvider", () => {
  beforeEach(() => vi.stubEnv("TAVILY_API_KEY", "tvly-test"));

  it("restricts to instagram.com and keeps only public posts, reels and tag pages", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        results: [
          { title: "Tech Daily on Instagram: \"AI agents are here #AIAgents\"", url: "https://www.instagram.com/p/CxYz12345/?igsh=abc", content: "AI agents are here #AIAgents", score: 0.9, published_date: null },
          { title: "@creator • Instagram reel", url: "https://www.instagram.com/creator/reel/AbCdE12345/", content: "Reel about coding agents", score: 0.7 },
          { title: "#aiagents hashtag on Instagram", url: "https://www.instagram.com/explore/tags/aiagents/", content: "Posts tagged", score: 0.5 },
          { title: "Login • Instagram", url: "https://www.instagram.com/accounts/login/", content: "Log in", score: 0.9 },
          { title: "Someone (@someone) • Instagram photos and videos", url: "https://www.instagram.com/someone/", content: "profile", score: 0.9 },
        ],
        images: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const out = await new InstagramSearchProvider().search(ctx());
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ include_domains: ["instagram.com"], time_range: "week", topic: "general" });

    // Three queries return the same 5 results; dedup by canonical URL leaves 3.
    expect(out.results.map((r) => r.url)).toEqual([
      "https://www.instagram.com/p/CxYz12345/",
      "https://www.instagram.com/reel/AbCdE12345/",
      "https://www.instagram.com/explore/tags/aiagents/",
    ]);
    expect(out.results[0]).toMatchObject({ author: "Tech Daily", publishedAt: null, discoveryMethod: "web_index", hashtags: ["#AIAgents"] });
    expect(out.results[1]).toMatchObject({ authorHandle: "creator" });
    expect(out.notes[0]).toMatch(/not the Instagram API/);
  });
});
