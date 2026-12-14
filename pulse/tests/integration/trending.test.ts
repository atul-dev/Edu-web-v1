import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildItems,
  getTrendingFeed,
  instagramFeed,
  tiktokFeed,
  topHashtags,
  trendingCacheKey,
  viewsPerHour,
  type FeedFetcher,
  type FeedResult,
} from "@/lib/trending/feeds";
import { getTrendingLimiter, handleTrendingRequest } from "@/lib/api/trending-handler";
import { MemoryCache, setCacheForTesting } from "@/lib/cache/cache";
import { ProviderError } from "@/lib/utils/http";
import type { PlatformPost } from "@/lib/types/trending";
import { jsonResponse, NOW } from "../support/fixtures";

const ENV_KEYS = [
  "TAVILY_API_KEY",
  "YOUTUBE_API_KEY",
  "TIKTOK_CLIENT_KEY",
  "TIKTOK_CLIENT_SECRET",
  "INSTAGRAM_ACCESS_TOKEN",
  "INSTAGRAM_BUSINESS_ACCOUNT_ID",
];

function post(id: string, overrides: Partial<PlatformPost> = {}): PlatformPost {
  return {
    platform: "youtube",
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
    title: `Video ${id}`,
    text: null,
    author: "Channel",
    authorHandle: null,
    publishedAt: new Date(NOW.getTime() - 10 * 3_600_000).toISOString(),
    thumbnailUrl: null,
    durationSeconds: 60,
    metrics: { views: 1000, likes: 10, comments: 1, shares: null },
    hashtags: ["#cricket"],
    dataSource: "platform_api",
    ...overrides,
  };
}

function result(posts: PlatformPost[], overrides: Partial<FeedResult> = {}): FeedResult {
  return {
    posts,
    dataSource: "platform_api",
    sourceLabel: "Test API",
    notes: ["note"],
    effectiveRegion: "IN",
    order: "platform",
    ...overrides,
  };
}

beforeEach(() => {
  for (const k of ENV_KEYS) vi.stubEnv(k, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setCacheForTesting(undefined);
});

describe("trending feed building", () => {
  it("ranks items, derives views/hour only from known values, and dedupes by URL", () => {
    const items = buildItems(
      result([
        post("aaaaaaaaaaa", { metrics: { views: 20_000, likes: 5, comments: null, shares: null } }),
        post("aaaaaaaaaaa"),
        post("bbbbbbbbbbb", { publishedAt: null }),
        post("ccccccccccc", { metrics: { views: null, likes: 3, comments: 1, shares: null } }),
      ]),
      NOW,
    );
    expect(items.map((i) => [i.rank, i.id])).toEqual([
      [1, "aaaaaaaaaaa"],
      [2, "bbbbbbbbbbb"],
      [3, "ccccccccccc"],
    ]);
    expect(items[0].viewsPerHour).toBe(2_000); // 20k views over 10 hours
    expect(items[1].viewsPerHour).toBeNull(); // unknown date
    expect(items[2].viewsPerHour).toBeNull(); // unknown views
  });

  it("sorts by views when the source has no ranking of its own", () => {
    const items = buildItems(
      result(
        [
          post("aaaaaaaaaaa", { metrics: { views: 5, likes: null, comments: null, shares: null } }),
          post("bbbbbbbbbbb", { metrics: { views: 500, likes: null, comments: null, shares: null } }),
        ],
        { order: "views" },
      ),
      NOW,
    );
    expect(items.map((i) => i.id)).toEqual(["bbbbbbbbbbb", "aaaaaaaaaaa"]);
  });

  it("never shows a negative or infinite rate for future-dated posts", () => {
    expect(viewsPerHour(post("x", { publishedAt: new Date(NOW.getTime() + 3_600_000).toISOString() }), NOW)).toBeNull();
    expect(viewsPerHour(post("x", { publishedAt: NOW.toISOString() }), NOW)).toBe(1000);
  });

  it("aggregates hashtags and skips generic ones", () => {
    const tags = topHashtags([
      post("a", { hashtags: ["#Cricket", "#fyp", "#viral"] }),
      post("b", { hashtags: ["#cricket", "#IPL"] }),
    ]);
    expect(tags).toEqual([
      { tag: "#cricket", count: 2 },
      { tag: "#ipl", count: 1 },
    ]);
  });
});

describe("getTrendingFeed", () => {
  it("caches successful feeds", async () => {
    const cache = new MemoryCache();
    const fetcher = vi.fn<FeedFetcher>(async () => result([post("aaaaaaaaaaa")]));
    const deps = { cache, now: () => NOW, fetchers: { youtube: fetcher } };
    const first = await getTrendingFeed("youtube", "IN", { deps });
    const second = await getTrendingFeed("youtube", "IN", { deps });
    expect(first.state).toBe("success");
    expect(first.items).toHaveLength(1);
    expect(first.topHashtags).toEqual([{ tag: "#cricket", count: 1 }]);
    expect(second).toEqual(first);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await cache.get(trendingCacheKey("youtube", "IN"))).not.toBeNull();
  });

  it("reports unconfigured and failing sources honestly and does not cache errors", async () => {
    const cache = new MemoryCache();
    const unconfigured = await getTrendingFeed("youtube", "IN", {
      deps: { cache, fetchers: { youtube: async () => Promise.reject(new ProviderError("unconfigured", "Add YOUTUBE_API_KEY.")) } },
    });
    expect(unconfigured).toMatchObject({ state: "unconfigured", message: "Add YOUTUBE_API_KEY.", items: [] });

    const failing = vi.fn<FeedFetcher>(async () => Promise.reject(new ProviderError("rate_limit", "Quota reached.")));
    const err = await getTrendingFeed("tiktok", "US", { deps: { cache, fetchers: { tiktok: failing } } });
    expect(err).toMatchObject({ state: "error", message: "Quota reached." });
    await getTrendingFeed("tiktok", "US", { deps: { cache, fetchers: { tiktok: failing } } });
    expect(failing).toHaveBeenCalledTimes(2);

    const crash = await getTrendingFeed("facebook", "US", { deps: { cache, fetchers: { facebook: async () => Promise.reject(new Error("boom secret")) } } });
    expect(crash.state).toBe("error");
    expect(crash.message).not.toContain("secret");
  });

  it("uses the US for TikTok in India (TikTok is blocked there) and labels index results", async () => {
    vi.stubEnv("TAVILY_API_KEY", "tvly-key");
    const fetchMock = vi.fn(async (_u: string, init: RequestInit) => {
      const body = JSON.parse(init.body as string);
      expect(body.include_domains).toEqual(["tiktok.com"]);
      return jsonResponse({
        results: [{ title: "Dance | TikTok", url: "https://www.tiktok.com/@dancer/video/7400000000000000005", content: "1.2M likes #dance", score: 0.6 }],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const out = await tiktokFeed({ region: "IN", now: NOW, cache: new MemoryCache() });
    expect(out.effectiveRegion).toBe("US");
    expect(out.dataSource).toBe("web_index");
    expect(out.notes[0]).toMatch(/blocked in India since June 2020/);
    expect(out.notes.join(" ")).toMatch(/Numbers .* are not available/);
    expect(out.posts[0].metrics).toEqual({ views: null, likes: null, comments: null, shares: null });
    expect(String(fetchMock.mock.calls[0][1].body)).toContain("United States");
  });

  it("uses the TikTok Research API with a region and view threshold when configured", async () => {
    vi.stubEnv("TIKTOK_CLIENT_KEY", "ck2");
    vi.stubEnv("TIKTOK_CLIENT_SECRET", "cs2");
    const bodies: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        if (url.includes("/oauth/token/")) return jsonResponse({ access_token: "tok", expires_in: 7200 });
        bodies.push(JSON.parse(init.body as string));
        return jsonResponse({ data: { videos: [] }, error: { code: "ok" } });
      }),
    );
    const out = await tiktokFeed({ region: "GB", now: NOW, cache: new MemoryCache() });
    expect(out.dataSource).toBe("platform_api");
    expect(out.order).toBe("views");
    expect(bodies[0]).toMatchObject({
      query: {
        and: [
          { field_name: "region_code", operation: "IN", field_values: ["GB"] },
          { field_name: "view_count", operation: "GTE", field_values: ["100000"] },
        ],
      },
      start_date: "20261206",
      end_date: "20261213",
    });
  });
});

describe("instagramFeed fallbacks", () => {
  function stubInstagram() {
    vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "tok");
    vi.stubEnv("INSTAGRAM_BUSINESS_ACCOUNT_ID", "17841400000000000");
    vi.stubEnv("TAVILY_API_KEY", "tvly");
  }

  it("falls back to the web index (with a note) when the Graph API fails", async () => {
    stubInstagram();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.startsWith("https://graph.facebook.com/")
          ? jsonResponse({ error: { message: "Invalid OAuth access token data.", code: 190, type: "OAuthException" } }, 400)
          : jsonResponse({ results: [{ title: "Reel", url: "https://www.instagram.com/reel/AbCdE12345/", content: "x", score: 0.5 }] }),
      ),
    );
    const out = await instagramFeed({ region: "IN", now: NOW, cache: new MemoryCache() });
    expect(out.dataSource).toBe("web_index");
    expect(out.notes[0]).toMatch(/Instagram Graph API rejected .* Showing web-index results instead\./);
    expect(out.posts).toHaveLength(1);
  });

  it("reports both failures when the fallback fails too", async () => {
    stubInstagram();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.startsWith("https://graph.facebook.com/") ? jsonResponse({ error: { code: 190 } }, 400) : jsonResponse({ detail: "bad key" }, 401),
      ),
    );
    const err = await instagramFeed({ region: "IN", now: NOW, cache: new MemoryCache() }).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.message).toMatch(/^Instagram Graph API rejected .* The web-index fallback also failed: Instagram discovery \(web index\) rejected/);
  });
});

describe("GET /api/trending handler", () => {
  beforeEach(() => {
    getTrendingLimiter().reset();
    setCacheForTesting(new MemoryCache());
  });

  it.each([
    ["platform=myspace&region=IN", "Unknown platform."],
    ["platform=youtube&region=India", "Region must be a two-letter country code."],
    ["platform=youtube&region=ZZ", "Unsupported region."],
    ["region=IN", "Unknown platform."],
    ["platform=youtube&extra=1", null],
  ])("rejects %s", async (qs, message) => {
    const res = await handleTrendingRequest(new Request(`http://x/api/trending?${qs}`));
    expect(res.status).toBe(400);
    if (message) expect((await res.json()).error).toBe(message);
  });

  it("returns an unconfigured feed (not fake data) when no keys are set", async () => {
    const res = await handleTrendingRequest(new Request("http://x/api/trending?platform=youtube&region=in"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ platform: "youtube", region: "IN", state: "unconfigured", items: [] });
    expect(body.message).toMatch(/YOUTUBE_API_KEY/);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("never includes the API key in the response", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "AIza-super-secret");
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: { errors: [{ reason: "keyInvalid" }] } }, 400)));
    const res = await handleTrendingRequest(new Request("http://x/api/trending?platform=youtube&region=US"));
    const text = await res.text();
    expect(JSON.parse(text).state).toBe("error");
    expect(text).not.toContain("AIza-super-secret");
  });

  it("rate limits per client", async () => {
    vi.stubEnv("TRENDING_RATE_LIMIT_PER_MINUTE", "2");
    const g = globalThis as unknown as { __pulseTrendingLimiter?: unknown };
    g.__pulseTrendingLimiter = undefined;
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await handleTrendingRequest(new Request("http://x/api/trending?platform=facebook&region=US"))).status);
    }
    expect(statuses).toEqual([200, 200, 429, 429]);
    g.__pulseTrendingLimiter = undefined;
  });
});
