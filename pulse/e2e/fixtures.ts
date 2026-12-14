import type { Page, Route } from "@playwright/test";
import type { ProviderStatus, SearchResponse, SearchResult, SearchStreamEvent, SourceId } from "../lib/types/search";
import { SOURCE_LABELS } from "../lib/types/search";
import type { TrendingFeed, TrendingItem, TrendingPlatform } from "../lib/types/trending";

const now = Date.now();
const ago = (h: number) => new Date(now - h * 3_600_000).toISOString();

function result(source: SourceId, i: number, over: Partial<SearchResult> = {}): SearchResult {
  const base: SearchResult = {
    id: `${source}_${i}`,
    source,
    title: source === "web" ? `Web headline ${i}: new coding agents released` : source === "instagram" ? `Instagram reel ${i}` : null,
    snippet: source === "x" ? `X post ${i}: everyone is trying the new agent framework #AIAgents` : `Snippet ${i} describing the coverage in more detail.`,
    summary: `AI summary for ${source} result ${i}.`,
    url: source === "x" ? `https://x.com/user${i}/status/18660000000000000${10 + i}` : source === "instagram" ? `https://www.instagram.com/reel/Abc${i}defgh/` : `https://news${i}.example.com/story-${i}`,
    author: source === "x" ? `User ${i}` : null,
    authorHandle: source === "x" ? `user${i}` : null,
    publishedAt: source === "instagram" ? null : ago(i + 1),
    engagement: source === "x" ? { likes: 1200 * (i + 1), comments: 40, shares: 300, views: null } : { likes: null, comments: null, shares: null, views: null },
    domain: source === "web" ? `news${i}.example.com` : source === "x" ? "x.com" : "instagram.com",
    imageUrl: null,
    hashtags: [],
    discoveryMethod: source === "x" ? "x_search_api" : "web_index",
    providerScore: null,
    relevanceScore: 0.9,
    freshnessScore: 0.8,
    engagementScore: source === "x" ? 0.6 : null,
    qualityScore: 0.6,
    finalScore: 0.8 - i * 0.01,
    alsoCoveredBy: [],
  };
  return { ...base, ...over };
}

function status(source: SourceId, state: ProviderStatus["state"], count: number, message: string | null = null): ProviderStatus {
  return { source, label: SOURCE_LABELS[source], state, message, resultCount: count, window: state === "success" ? "24h" : null, notes: [], durationMs: 1200 };
}

export function buildResponse(opts: { topic?: string; x?: number; instagram?: number; web?: number; instagramState?: ProviderStatus["state"]; message?: string } = {}): SearchResponse {
  const topic = opts.topic ?? "AI agents";
  const counts = { x: opts.x ?? 3, instagram: opts.instagram ?? 2, web: opts.web ?? 4 };
  const igState = opts.instagramState ?? (counts.instagram ? "success" : "empty");
  const results = [
    ...Array.from({ length: counts.x }, (_, i) => result("x", i)),
    ...(igState === "success" ? Array.from({ length: counts.instagram }, (_, i) => result("instagram", i)) : []),
    ...Array.from({ length: counts.web }, (_, i) => result("web", i)),
  ];
  const total = results.length;
  return {
    topic,
    normalizedTopic: topic.toLowerCase(),
    extendedWindow: false,
    expansion: { original: topic, queries: [topic, `${topic} latest releases`], keywords: [], hashtags: ["#AIAgents"], people: [], companies: [], products: [], events: [], method: "ai" },
    results,
    providers: [
      status("x", counts.x ? "success" : "empty", counts.x),
      status("instagram", igState, igState === "success" ? counts.instagram : 0, opts.message ?? null),
      status("tiktok", "unconfigured", 0, "TikTok search is not configured."),
      status("youtube", "unconfigured", 0, "YouTube search is not configured (YOUTUBE_API_KEY is missing)."),
      status("facebook", "unconfigured", 0, "Facebook discovery is not configured."),
      status("web", counts.web ? "success" : "empty", counts.web),
    ],
    trending: total
      ? { bullets: ["Developers are discussing new autonomous coding agents.", "Open-source agent frameworks are receiving attention.", "Recent product releases are driving conversations."], insufficientEvidence: false, method: "ai", note: null }
      : { bullets: [], insufficientEvidence: true, method: "ai", note: "There is not enough recent, relevant discussion to describe a clear trend." },
    stats: { sourcesAttempted: 3, sourcesSucceeded: igState === "error" ? 2 : 3, totalBeforeProcessing: total, duplicatesRemoved: 1, spamRemoved: 0, irrelevantRemoved: 0, durationMs: 4200 },
    aiProcessing: "ai",
    aiNote: null,
    cached: false,
    generatedAt: new Date(now).toISOString(),
  };
}

export function ndjson(response: SearchResponse): string {
  const events: SearchStreamEvent[] = [
    { type: "status", stage: "understanding", message: "Understanding your topic..." },
    { type: "expansion", expansion: response.expansion },
    ...response.providers.map((p) => ({ type: "provider" as const, status: p, results: response.results.filter((r) => r.source === p.source) })),
    { type: "final", response },
  ];
  return events.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

/** Mocks POST /api/search(/refresh); returns a list of request paths seen. */
export async function mockSearch(page: Page, response: SearchResponse | ((path: string) => SearchResponse), opts: { delayMs?: number } = {}): Promise<string[]> {
  const seen: string[] = [];
  await page.route(/\/api\/search(\/refresh)?$/, async (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    seen.push(path);
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    const body = ndjson(typeof response === "function" ? response(path) : response);
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body });
  });
  return seen;
}

// ---- Trending (test-only fixture data; never used by the app) ----

function trendingItem(platform: TrendingPlatform, i: number, withNumbers: boolean): TrendingItem {
  const views = withNumbers ? 5_000_000 - i * 400_000 : null;
  const hours = 6 + i * 5;
  return {
    platform,
    id: `${platform}_${i}`,
    url: platform === "youtube" ? `https://www.youtube.com/watch?v=vid${i}abcdefg` : `https://www.tiktok.com/@creator${i}/video/74000000000000000${10 + i}`,
    title: `${platform} trending video ${i} #DanceChallenge`,
    text: null,
    author: platform === "youtube" ? `Channel ${i}` : `@creator${i}`,
    authorHandle: null,
    publishedAt: ago(hours),
    thumbnailUrl: null,
    durationSeconds: withNumbers ? 200 + i : null,
    metrics: withNumbers
      ? { views, likes: 90_000 - i * 1_000 + (i === 2 ? 200_000 : 0), comments: 3_000 + i, shares: platform === "tiktok" ? 12_000 : null }
      : { views: null, likes: null, comments: null, shares: null },
    hashtags: ["#DanceChallenge", `#tag${i}`],
    dataSource: withNumbers ? "platform_api" : "web_index",
    rank: i + 1,
    viewsPerHour: views === null ? null : Math.round(views / hours),
  };
}

export function buildTrendingFeed(platform: TrendingPlatform, region: string, opts: { count?: number; state?: TrendingFeed["state"]; message?: string } = {}): TrendingFeed {
  const withNumbers = platform === "youtube" || platform === "tiktok";
  const state = opts.state ?? "success";
  const items = state === "success" ? Array.from({ length: opts.count ?? 5 }, (_, i) => trendingItem(platform, i, withNumbers)) : [];
  return {
    platform,
    region,
    effectiveRegion: platform === "tiktok" && region === "IN" ? "US" : region,
    state,
    dataSource: state === "success" || state === "empty" ? (withNumbers ? "platform_api" : "web_index") : null,
    sourceLabel: state === "success" || state === "empty" ? (withNumbers ? "Official API" : "Web index · numbers unavailable") : null,
    message: opts.message ?? (state === "empty" ? "Nothing found." : null),
    notes: platform === "tiktok" && region === "IN" ? ["TikTok has been blocked in India since June 2020."] : [],
    items,
    topHashtags: items.length ? [{ tag: "#dancechallenge", count: items.length }] : [],
    externalLinks: [],
    fetchedAt: new Date(now).toISOString(),
  };
}

/** Mocks GET /api/trending; returns the query strings seen. */
export async function mockTrending(page: Page, make: (platform: TrendingPlatform, region: string) => TrendingFeed | { status: number; error: string }): Promise<string[]> {
  const seen: string[] = [];
  await page.route(/\/api\/trending\?/, async (route: Route) => {
    const url = new URL(route.request().url());
    seen.push(url.search);
    const out = make(url.searchParams.get("platform") as TrendingPlatform, url.searchParams.get("region") ?? "IN");
    if ("error" in out && "status" in out) await route.fulfill({ status: out.status, json: { error: out.error } });
    else await route.fulfill({ status: 200, json: out });
  });
  return seen;
}
