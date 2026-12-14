import "server-only";
import { config } from "@/lib/config";
import { getCache, type Cache } from "@/lib/cache/cache";
import { youtubeMostPopular } from "@/lib/platforms/youtube";
import { tiktokQueryVideos } from "@/lib/platforms/tiktok";
import { instagramTopMedia } from "@/lib/platforms/instagram-graph";
import { indexDiscovery } from "@/lib/platforms/web-index";
import type {
  PlatformPost,
  TrendingDataSource,
  TrendingFeed,
  TrendingItem,
  TrendingPlatform,
} from "@/lib/types/trending";
import { TRENDING_PLATFORM_LABELS } from "@/lib/types/trending";
import { ProviderError } from "@/lib/utils/http";
import { ageHours } from "@/lib/utils/time";
import { regionName, TIKTOK_FALLBACK_REGION, TIKTOK_UNAVAILABLE_REGIONS } from "./regions";

export const TRENDING_CACHE_VERSION = "v1";
export const MAX_TRENDING_ITEMS = 25;

export const TIKTOK_CREATIVE_CENTER_URL = "https://ads.tiktok.com/business/creativecenter/";
/** Minimum views for a TikTok video to count as "viral" in the Research API query. */
export const TIKTOK_VIRAL_MIN_VIEWS = 100_000;

export interface FeedContext {
  region: string;
  now: Date;
  signal?: AbortSignal;
  cache: Cache;
}

export interface FeedResult {
  posts: PlatformPost[];
  dataSource: TrendingDataSource;
  sourceLabel: string;
  notes: string[];
  externalLinks?: { label: string; url: string }[];
  effectiveRegion: string | null;
  /** How to order the posts: keep the platform's order, or sort by a metric. */
  order: "platform" | "views" | "interactions";
}

export type FeedFetcher = (ctx: FeedContext) => Promise<FeedResult>;

export function trendingCacheKey(platform: TrendingPlatform, region: string): string {
  return `pulse:trending:${TRENDING_CACHE_VERSION}:${platform}:${region}`;
}

function timeout(): number {
  return config.limits.providerTimeoutMs;
}

function tiktokRegion(region: string): { effective: string; note: string | null } {
  if (TIKTOK_UNAVAILABLE_REGIONS.has(region)) {
    return {
      effective: TIKTOK_FALLBACK_REGION,
      note: `TikTok has been blocked in ${regionName(region)} since June 2020, so there is no local TikTok feed. Showing ${regionName(TIKTOK_FALLBACK_REGION)} instead: formats that take off there often show up on Instagram Reels and YouTube Shorts next.`,
    };
  }
  return { effective: region, note: null };
}

const INDEX_NOTE =
  "Found through a public web search index, not the platform's API. Numbers (views, likes, shares) are not available from the index, so none are shown. Coverage is partial.";

async function fromIndex(
  platform: "tiktok" | "instagram" | "facebook",
  queries: string[],
  ctx: FeedContext,
  extraNotes: string[],
  effectiveRegion: string | null,
): Promise<FeedResult> {
  const apiKey = config.keys.tavily;
  if (!apiKey) throw new ProviderError("unconfigured", "TAVILY_API_KEY is missing.");
  const { posts, errors } = await indexDiscovery(platform, queries, { apiKey, timeoutMs: timeout(), signal: ctx.signal });
  const notes = [...extraNotes, INDEX_NOTE];
  if (errors.length > 0) notes.push(`${errors.length} of ${queries.length} index queries failed; the list may be incomplete.`);
  const domain = platform === "facebook" ? "facebook.com" : `${platform}.com`;
  return {
    posts,
    dataSource: "web_index",
    sourceLabel: `Web index (${domain}) · numbers unavailable`,
    notes,
    effectiveRegion,
    order: "platform",
  };
}

export const youtubeFeed: FeedFetcher = async (ctx) => {
  const apiKey = config.keys.youtube;
  if (!apiKey) {
    throw new ProviderError(
      "unconfigured",
      "YouTube trending needs YOUTUBE_API_KEY (YouTube Data API v3, free daily quota). Add it to the server environment.",
    );
  }
  const posts = await youtubeMostPopular({ apiKey, regionCode: ctx.region, maxResults: MAX_TRENDING_ITEMS, timeoutMs: timeout(), signal: ctx.signal });
  return {
    posts,
    dataSource: "platform_api",
    sourceLabel: "YouTube Data API · official most-popular chart",
    notes: [
      "Ranked by YouTube's own most-popular chart for this region. View, like and comment counts are YouTube's public statistics. Share counts are not available from the YouTube API.",
    ],
    effectiveRegion: ctx.region,
    order: "platform",
  };
};

export const tiktokFeed: FeedFetcher = async (ctx) => {
  const { effective, note } = tiktokRegion(ctx.region);
  const notes = note ? [note] : [];
  const links = [{ label: "TikTok Creative Center (official trend charts)", url: TIKTOK_CREATIVE_CENTER_URL }];
  const key = config.keys.tiktokClientKey;
  const secret = config.keys.tiktokClientSecret;
  if (key && secret) {
    const end = ctx.now;
    const start = new Date(end.getTime() - 7 * 86_400_000);
    const posts = await tiktokQueryVideos({
      clientKey: key,
      clientSecret: secret,
      conditions: [
        { field_name: "region_code", operation: "IN", field_values: [effective] },
        { field_name: "view_count", operation: "GTE", field_values: [String(TIKTOK_VIRAL_MIN_VIEWS)] },
      ],
      startDate: start,
      endDate: end,
      maxCount: 100,
      timeoutMs: timeout(),
      signal: ctx.signal,
    });
    return {
      posts,
      dataSource: "platform_api",
      sourceLabel: "TikTok Research API · official data",
      notes: [
        ...notes,
        `Videos posted in the last 7 days with at least ${TIKTOK_VIRAL_MIN_VIEWS.toLocaleString("en-US")} views, sorted by views (from up to 100 matches). TikTok notes that new videos can take ~48 hours to appear and counts can lag by up to 10 days.`,
      ],
      externalLinks: links,
      effectiveRegion: effective,
      order: "views",
    };
  }
  if (!config.keys.tavily) {
    throw new ProviderError(
      "unconfigured",
      "TikTok trends need TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET (TikTok Research API, approved researchers only) or TAVILY_API_KEY for web-index discovery.",
    );
  }
  const country = regionName(effective);
  const result = await fromIndex(
    "tiktok",
    [`viral video ${country}`, "trending sound viral video", "#fyp viral trend"],
    ctx,
    [...notes, "The official TikTok Research API is not configured (it is limited to approved researchers), so view counts are unavailable."],
    effective,
  );
  return { ...result, externalLinks: links };
};

export const instagramFeed: FeedFetcher = async (ctx) => {
  const token = config.keys.instagramAccessToken;
  const userId = config.keys.instagramBusinessAccountId;
  const tags = config.platforms.instagramTrendingHashtags;
  const fallbackNotes: string[] = [];
  if (token && userId && tags.length > 0) {
    try {
      const settled = await Promise.allSettled(
        tags.map((hashtag) =>
          instagramTopMedia({
            accessToken: token,
            userId,
            version: config.platforms.metaGraphVersion,
            hashtag,
            limit: 25,
            timeoutMs: timeout(),
            signal: ctx.signal,
            cache: ctx.cache,
          }),
        ),
      );
      const posts = settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
      const failures = settled.filter((s): s is PromiseRejectedResult => s.status === "rejected");
      if (failures.length === settled.length) throw failures[0].reason;
      const notes = [
        `Top posts for ${tags.map((t) => `#${t}`).join(", ")} from the Instagram Graph API hashtag search. Instagram does not report a region for these posts, so the list is global. Like counts are missing when the owner hides them; the API does not provide view or share counts.`,
      ];
      if (failures.length > 0) notes.push(`${failures.length} of ${tags.length} hashtags could not be loaded.`);
      return {
        posts,
        dataSource: "platform_api",
        sourceLabel: "Instagram Graph API · official hashtag top media",
        notes,
        effectiveRegion: null,
        order: "interactions",
      };
    } catch (err) {
      if (!config.keys.tavily) throw err;
      const msg = err instanceof ProviderError ? err.message : "The Instagram Graph API request failed.";
      fallbackNotes.push(`${msg} Showing web-index results instead.`);
    }
  } else if (!config.keys.tavily) {
    throw new ProviderError(
      "unconfigured",
      "Instagram trends need INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_BUSINESS_ACCOUNT_ID (Instagram Graph API) or TAVILY_API_KEY for web-index discovery.",
    );
  } else {
    fallbackNotes.push("The Instagram Graph API is not configured, so like and comment counts are unavailable.");
  }
  const country = regionName(ctx.region);
  try {
    return await fromIndex("instagram", [`viral reel ${country}`, "trending reels this week", "#reels viral"], ctx, fallbackNotes, ctx.region);
  } catch (err) {
    // Keep the Graph API failure visible when the fallback fails too.
    if (fallbackNotes.length > 0 && config.platforms.instagramGraphConfigured && err instanceof ProviderError && err.code !== "aborted") {
      throw new ProviderError(err.code, `${fallbackNotes[0].replace(/ Showing web-index results instead\.$/, "")} The web-index fallback also failed: ${err.message}`);
    }
    throw err;
  }
};

export const facebookFeed: FeedFetcher = async (ctx) => {
  if (!config.keys.tavily) {
    throw new ProviderError("unconfigured", "Facebook discovery needs TAVILY_API_KEY (web index).");
  }
  const country = regionName(ctx.region);
  return fromIndex(
    "facebook",
    [`viral video ${country}`, "viral reels this week", "trending video facebook"],
    ctx,
    [
      "Meta does not offer an API for discovering public Facebook posts or videos (the Meta Content Library is limited to approved researchers), so Facebook is web-index discovery only.",
    ],
    ctx.region,
  );
};

export const DEFAULT_FETCHERS: Record<TrendingPlatform, FeedFetcher> = {
  youtube: youtubeFeed,
  tiktok: tiktokFeed,
  instagram: instagramFeed,
  facebook: facebookFeed,
};

function interactions(p: PlatformPost): number {
  return (p.metrics.likes ?? 0) + 2 * (p.metrics.comments ?? 0) + 3 * (p.metrics.shares ?? 0);
}

/** views / hours since posting; null unless both are known. */
export function viewsPerHour(post: PlatformPost, now: Date): number | null {
  if (post.metrics.views === null || !post.publishedAt) return null;
  const t = Date.parse(post.publishedAt);
  // Allow a few minutes of clock skew; anything further in the future is bad data.
  if (Number.isNaN(t) || t > now.getTime() + 10 * 60_000) return null;
  const hours = ageHours(post.publishedAt, now);
  if (hours === null) return null;
  return Math.round(post.metrics.views / Math.max(1, hours));
}

export function topHashtags(posts: PlatformPost[], limit = 10): { tag: string; count: number }[] {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const p of posts) {
    for (const tag of new Set(p.hashtags.map((h) => h.toLowerCase()))) {
      if (/^#(fyp|foryou|foryoupage|viral|trending|reels|shorts|explore|youtube|tiktok|instagram|facebook)$/.test(tag)) continue;
      const entry = counts.get(tag) ?? { tag, count: 0 };
      entry.count++;
      counts.set(tag, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)).slice(0, limit);
}

export function buildItems(result: FeedResult, now: Date): TrendingItem[] {
  const seen = new Set<string>();
  let posts = result.posts.filter((p) => (seen.has(p.url) ? false : (seen.add(p.url), true)));
  if (result.order === "views") posts = [...posts].sort((a, b) => (b.metrics.views ?? -1) - (a.metrics.views ?? -1));
  if (result.order === "interactions") posts = [...posts].sort((a, b) => interactions(b) - interactions(a));
  return posts.slice(0, MAX_TRENDING_ITEMS).map((p, i) => ({ ...p, rank: i + 1, viewsPerHour: viewsPerHour(p, now) }));
}

export interface TrendingDeps {
  cache?: Cache;
  now?: () => Date;
  fetchers?: Partial<Record<TrendingPlatform, FeedFetcher>>;
}

export async function getTrendingFeed(
  platform: TrendingPlatform,
  region: string,
  opts: { signal?: AbortSignal; deps?: TrendingDeps } = {},
): Promise<TrendingFeed> {
  const cache = opts.deps?.cache ?? getCache();
  const now = (opts.deps?.now ?? (() => new Date()))();
  const key = trendingCacheKey(platform, region);
  const cached = await cache.get<TrendingFeed>(key);
  if (cached) return cached;

  const fetcher = opts.deps?.fetchers?.[platform] ?? DEFAULT_FETCHERS[platform];
  const base = {
    platform,
    region,
    fetchedAt: now.toISOString(),
    items: [] as TrendingItem[],
    topHashtags: [],
    externalLinks: [],
  };
  try {
    const result = await fetcher({ region, now, signal: opts.signal, cache });
    const items = buildItems(result, now);
    const feed: TrendingFeed = {
      ...base,
      effectiveRegion: result.effectiveRegion,
      state: items.length > 0 ? "success" : "empty",
      dataSource: result.dataSource,
      sourceLabel: result.sourceLabel,
      message: items.length > 0 ? null : `No ${TRENDING_PLATFORM_LABELS[platform]} items were found right now.`,
      notes: result.notes,
      items,
      topHashtags: topHashtags(items),
      externalLinks: result.externalLinks ?? [],
    };
    await cache.set(key, feed, items.length > 0 ? config.limits.trendingCacheTtlSeconds : 300);
    return feed;
  } catch (err) {
    if (err instanceof ProviderError && err.code === "aborted") throw err;
    const providerErr = err instanceof ProviderError ? err : null;
    if (!providerErr) console.error("[pulse] trending feed failed:", err instanceof Error ? err.name : "unknown");
    return {
      ...base,
      effectiveRegion: null,
      state: providerErr?.code === "unconfigured" ? "unconfigured" : "error",
      dataSource: null,
      sourceLabel: null,
      message: providerErr?.message ?? `Could not load ${TRENDING_PLATFORM_LABELS[platform]} trends right now.`,
      notes: [],
    };
  }
}
