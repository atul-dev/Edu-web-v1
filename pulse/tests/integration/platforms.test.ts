import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseIsoDuration,
  youtubeMostPopular,
  youtubeSearch,
  YOUTUBE_API_BASE,
} from "@/lib/platforms/youtube";
import {
  mapTikTokVideo,
  resetTikTokTokenForTesting,
  tiktokDate,
  tiktokQueryVideos,
  TIKTOK_TOKEN_ENDPOINT,
  TIKTOK_VIDEO_QUERY_ENDPOINT,
} from "@/lib/platforms/tiktok";
import { instagramTopMedia } from "@/lib/platforms/instagram-graph";
import { indexDiscovery, mapIndexResult } from "@/lib/platforms/web-index";
import { MemoryCache } from "@/lib/cache/cache";
import { ProviderError, quoteBigInts } from "@/lib/utils/http";
import { YouTubeSearchProvider, TikTokSearchProvider, FacebookSearchProvider } from "@/lib/search/providers/platform-providers";
import { jsonResponse, makeExpansion, NOW } from "../support/fixtures";

const KEY = "yt-secret-key-123";

function ytVideo(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    snippet: {
      publishedAt: "2026-12-13T08:00:00Z",
      title: `Video ${id} #MatchDay`,
      description: "Highlights #Cricket",
      channelTitle: "Sports Channel",
      tags: ["cricket highlights", "IPL"],
      thumbnails: { high: { url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` } },
    },
    statistics: { viewCount: "1200000", likeCount: "54000", commentCount: "3100" },
    contentDetails: { duration: "PT4M13S" },
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("YouTube Data API client", () => {
  it("requests the official most-popular chart and maps real statistics", async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
      jsonResponse({
        items: [
          ytVideo("abcDEF12345"),
          ytVideo("hidLikes123", { statistics: { viewCount: "500", commentCount: "2" } }),
          { id: "bad" }, // no snippet: dropped
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const posts = await youtubeMostPopular({ apiKey: KEY, regionCode: "IN", maxResults: 25, timeoutMs: 5000 });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe(`${YOUTUBE_API_BASE}/videos`);
    expect(url.searchParams.get("chart")).toBe("mostPopular");
    expect(url.searchParams.get("regionCode")).toBe("IN");
    expect(url.searchParams.get("part")).toBe("snippet,statistics,contentDetails");
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "GET" });

    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      platform: "youtube",
      url: "https://www.youtube.com/watch?v=abcDEF12345",
      author: "Sports Channel",
      durationSeconds: 253,
      metrics: { views: 1_200_000, likes: 54_000, comments: 3_100, shares: null },
      dataSource: "platform_api",
      thumbnailUrl: "https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg",
    });
    expect(posts[0].hashtags).toEqual(expect.arrayContaining(["#MatchDay", "#Cricket", "#IPL"]));
    // Hidden like counts stay null; nothing is invented.
    expect(posts[1].metrics).toEqual({ views: 500, likes: null, comments: 2, shares: null });
  });

  it("parses ISO-8601 durations", () => {
    expect(parseIsoDuration("PT1H2M3S")).toBe(3723);
    expect(parseIsoDuration("PT45S")).toBe(45);
    expect(parseIsoDuration("P1D")).toBe(86_400);
    expect(parseIsoDuration("nonsense")).toBeNull();
    expect(parseIsoDuration(null)).toBeNull();
  });

  it("searches, then fetches statistics for the found ids", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ items: [{ id: { kind: "youtube#video", videoId: "abcDEF12345" } }, { id: { kind: "youtube#channel" } }] }))
      .mockResolvedValueOnce(jsonResponse({ items: [ytVideo("abcDEF12345")] }));
    vi.stubGlobal("fetch", fetchMock);
    const posts = await youtubeSearch({ apiKey: KEY, query: "ipl final", publishedAfter: NOW, maxResults: 10, timeoutMs: 5000 });
    const searchUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(searchUrl.pathname).toBe("/youtube/v3/search");
    expect(searchUrl.searchParams.get("type")).toBe("video");
    expect(searchUrl.searchParams.get("q")).toBe("ipl final");
    expect(searchUrl.searchParams.get("publishedAfter")).toBe(NOW.toISOString());
    const statsUrl = new URL(fetchMock.mock.calls[1][0]);
    expect(statsUrl.searchParams.get("id")).toBe("abcDEF12345");
    expect(posts).toHaveLength(1);
  });

  it.each([
    [403, { error: { errors: [{ reason: "quotaExceeded" }] } }, "rate_limit"],
    [400, { error: { errors: [{ reason: "keyInvalid" }], message: "API key not valid." } }, "auth"],
    [500, {}, "upstream"],
  ])("maps HTTP %i errors without exposing the key", async (status, body, code) => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse(body, status)));
    const err = await youtubeMostPopular({ apiKey: KEY, regionCode: "US", maxResults: 5, timeoutMs: 5000 }).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.code).toBe(code);
    expect(String(err.message)).not.toContain(KEY);
  });
});

describe("TikTok Research API client", () => {
  beforeEach(() => resetTikTokTokenForTesting());

  const video = {
    id: "7400000000000000001",
    video_description: "New dance trend #dancechallenge #fyp",
    create_time: Math.floor(Date.parse("2026-12-12T12:00:00Z") / 1000),
    region_code: "US",
    view_count: 2_500_000,
    like_count: 310_000,
    comment_count: 4_200,
    share_count: 18_000,
    hashtag_names: ["dancechallenge", "fyp"],
    username: "dancer.one",
    video_duration: 21,
  };

  it("gets a client token (form-encoded, cached) and queries videos", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url === TIKTOK_TOKEN_ENDPOINT) return jsonResponse({ access_token: "clt.token", expires_in: 7200, token_type: "Bearer" });
      expect(url.startsWith(TIKTOK_VIDEO_QUERY_ENDPOINT + "?fields=")).toBe(true);
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer clt.token");
      // The real API returns 64-bit ids as bare JSON numbers.
      const body = JSON.stringify({ data: { videos: [{ ...video, id: "__ID__" }], cursor: 1, has_more: false, search_id: "s" }, error: { code: "ok", message: "" } });
      return new Response(body.replace('"__ID__"', "7400000000000000001"), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const opts = {
      clientKey: "ck",
      clientSecret: "cs-secret",
      conditions: [{ field_name: "region_code", operation: "IN" as const, field_values: ["US"] }],
      startDate: new Date("2026-12-06T00:00:00Z"),
      endDate: NOW,
      maxCount: 100,
      timeoutMs: 5000,
    };
    const posts = await tiktokQueryVideos(opts);
    await tiktokQueryVideos(opts);

    const tokenCalls = fetchMock.mock.calls.filter((c) => c[0] === TIKTOK_TOKEN_ENDPOINT);
    expect(tokenCalls).toHaveLength(1); // cached
    const tokenInit = tokenCalls[0][1] as RequestInit;
    expect((tokenInit.headers as Record<string, string>)["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(String(tokenInit.body)).toBe("client_key=ck&client_secret=cs-secret&grant_type=client_credentials");

    const queryBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(queryBody).toEqual({
      query: { and: opts.conditions },
      start_date: "20261206",
      end_date: "20261213",
      max_count: 100,
      is_random: false,
    });
    expect(posts[0]).toMatchObject({
      url: "https://www.tiktok.com/@dancer.one/video/7400000000000000001",
      author: "@dancer.one",
      publishedAt: "2026-12-12T12:00:00.000Z",
      metrics: { views: 2_500_000, likes: 310_000, comments: 4_200, shares: 18_000 },
      dataSource: "platform_api",
    });
    expect(posts[0].hashtags).toEqual(["#dancechallenge", "#fyp"]);
  });

  it("quotes 64-bit ids before parsing so they keep full precision", () => {
    expect(JSON.parse(quoteBigInts('{"id": 7400000000000000001, "view_count": 12, "x":[{"id":7400000000000000009}]}', ["id"]))).toEqual({
      id: "7400000000000000001",
      view_count: 12,
      x: [{ id: "7400000000000000009" }],
    });
  });

  it("drops videos without a username (no URL can be built) and reports API errors", async () => {
    expect(mapTikTokVideo({ ...video, username: null })).toBeNull();
    expect(tiktokDate(new Date("2026-01-05T23:00:00Z"))).toBe("20260105");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === TIKTOK_TOKEN_ENDPOINT
          ? jsonResponse({ access_token: "t", expires_in: 7200 })
          : jsonResponse({ data: {}, error: { code: "daily_quota_limit_exceeded_rate_limit", message: "x" } }),
      ),
    );
    const err = await tiktokQueryVideos({
      clientKey: "ck",
      clientSecret: "cs",
      conditions: [],
      startDate: NOW,
      endDate: NOW,
      maxCount: 10,
      timeoutMs: 5000,
    }).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.code).toBe("rate_limit");
  });

  it("treats rejected credentials as an auth error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "invalid_client", error_description: "Client key or secret is incorrect." }, 401)));
    const err = await tiktokQueryVideos({ clientKey: "ck", clientSecret: "cs-secret", conditions: [], startDate: NOW, endDate: NOW, maxCount: 1, timeoutMs: 5000 }).catch((e) => e);
    expect(err.code).toBe("auth");
    expect(err.message).not.toContain("cs-secret");
  });
});

describe("Instagram Graph API client", () => {
  const opts = { accessToken: "IGQ-secret-token", userId: "17841400000000000", version: "v26.0", timeoutMs: 5000 };

  it("looks up the hashtag id once (cached) and maps top media", async () => {
    const fetchMock = vi.fn(async (raw: string) => {
      const url = new URL(raw);
      expect(url.origin).toBe("https://graph.facebook.com");
      if (url.pathname === "/v26.0/ig_hashtag_search") {
        expect(url.searchParams.get("q")).toBe("viral");
        expect(url.searchParams.get("user_id")).toBe(opts.userId);
        return jsonResponse({ data: [{ id: "17843853986012965" }] });
      }
      expect(url.pathname).toBe("/v26.0/17843853986012965/top_media");
      expect(url.searchParams.get("fields")).toBe("id,caption,media_type,permalink,timestamp,like_count,comments_count");
      return jsonResponse({
        data: [
          { id: "1", caption: "Sunset #travel", media_type: "VIDEO", permalink: "https://www.instagram.com/reel/AbCdE12345/", timestamp: "2026-12-12T10:00:00+0000", like_count: 9100, comments_count: 120 },
          { id: "2", caption: "Hidden likes", media_type: "IMAGE", permalink: "https://www.instagram.com/p/XyZ987654/", comments_count: 4 },
          { id: "3", caption: "No permalink" },
        ],
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const cache = new MemoryCache();
    const posts = await instagramTopMedia({ ...opts, cache, hashtag: "#Viral", limit: 25 });
    await instagramTopMedia({ ...opts, cache, hashtag: "viral", limit: 25 });
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes("ig_hashtag_search"))).toHaveLength(1);
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      url: "https://www.instagram.com/reel/AbCdE12345/",
      metrics: { views: null, likes: 9100, comments: 120, shares: null },
      dataSource: "platform_api",
    });
    expect(posts[0].hashtags).toEqual(["#viral", "#travel"]);
    expect(posts[1].metrics.likes).toBeNull();
  });

  it("maps an invalid token (OAuthException 190) to auth without leaking it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: { message: "Invalid OAuth access token.", type: "OAuthException", code: 190, fbtrace_id: "x" } }, 400)),
    );
    const err = await instagramTopMedia({ ...opts, hashtag: "viral", limit: 5 }).catch((e) => e);
    expect(err.code).toBe("auth");
    expect(err.message).not.toContain(opts.accessToken);
  });

  it("maps Graph throttling (code 4) to rate_limit", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: { message: "Application request limit reached", code: 4 } }, 403)));
    const err = await instagramTopMedia({ ...opts, hashtag: "viral", limit: 5 }).catch((e) => e);
    expect(err.code).toBe("rate_limit");
  });
});

describe("web-index discovery", () => {
  it("keeps only real content URLs and never attaches numbers", () => {
    const tt = mapIndexResult("tiktok", { title: "Dance trend | TikTok", url: "https://www.tiktok.com/@user.a/video/7400000000000000002?lang=en", content: "300K likes #dance" });
    expect(tt).toMatchObject({
      url: "https://www.tiktok.com/@user.a/video/7400000000000000002",
      title: "Dance trend",
      author: "@user.a",
      dataSource: "web_index",
      metrics: { views: null, likes: null, comments: null, shares: null },
    });
    expect(mapIndexResult("tiktok", { title: "TikTok - Make Your Day", url: "https://www.tiktok.com/login", content: "" })).toBeNull();
    expect(mapIndexResult("facebook", { title: "Log in", url: "https://www.facebook.com/login.php", content: "x" })).toBeNull();
    expect(mapIndexResult("facebook", { title: "Viral clip", url: "https://www.facebook.com/reel/123456789012/?s=x", content: "wow" })?.url).toBe(
      "https://www.facebook.com/reel/123456789012",
    );
    expect(mapIndexResult("instagram", { title: "Instagram", url: "https://www.instagram.com/someone/", content: "" })).toBeNull();
  });

  it("restricts Tavily to the platform domain", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ results: [] }));
    vi.stubGlobal("fetch", fetchMock);
    await indexDiscovery("facebook", ["a", "b"], { apiKey: "tvly", timeoutMs: 5000 });
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ include_domains: ["facebook.com", "fb.watch"], time_range: "week", query: "a" });
  });
});

describe("platform topic-search providers", () => {
  const ctx = {
    topic: "IPL final",
    expansion: makeExpansion("IPL final"),
    extendedWindow: false,
    signal: new AbortController().signal,
    now: NOW,
    maxResults: 15,
  };

  it("YouTube is unconfigured without a key and widens to 7 days when sparse", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const yt = new YouTubeSearchProvider();
    expect(yt.isConfigured()).toBe(false);
    await expect(yt.search(ctx)).rejects.toMatchObject({ code: "unconfigured" });

    vi.stubEnv("YOUTUBE_API_KEY", KEY);
    const fetchMock = vi.fn(async (raw: string) => {
      const url = new URL(raw);
      if (url.pathname.endsWith("/search")) return jsonResponse({ items: [{ id: { videoId: "abcDEF12345" } }] });
      return jsonResponse({ items: [ytVideo("abcDEF12345")] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const out = await yt.search(ctx);
    expect(out.window).toBe("7d");
    expect(out.results[0]).toMatchObject({ source: "youtube", discoveryMethod: "platform_api", engagement: { views: 1_200_000 } });
  });

  it("TikTok falls back to the web index when the Research API is not configured", async () => {
    vi.stubEnv("TIKTOK_CLIENT_KEY", "");
    vi.stubEnv("TIKTOK_CLIENT_SECRET", "");
    vi.stubEnv("TAVILY_API_KEY", "tvly");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ results: [{ title: "IPL edit", url: "https://www.tiktok.com/@fan/video/7400000000000000003", content: "edit", score: 0.4 }] })),
    );
    const out = await new TikTokSearchProvider().search(ctx);
    expect(out.results).toHaveLength(1);
    expect(out.results[0].discoveryMethod).toBe("web_index");
    expect(out.notes.join(" ")).toMatch(/not the TikTok API/);
  });

  it("Facebook requires Tavily", async () => {
    vi.stubEnv("TAVILY_API_KEY", "");
    expect(new FacebookSearchProvider().isConfigured()).toBe(false);
  });
});
