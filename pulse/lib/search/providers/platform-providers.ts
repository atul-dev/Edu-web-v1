import "server-only";
import { config } from "@/lib/config";
import { youtubeSearch } from "@/lib/platforms/youtube";
import { tiktokQueryVideos } from "@/lib/platforms/tiktok";
import { indexDiscovery } from "@/lib/platforms/web-index";
import { normalizeMany, type RawResultInput } from "@/lib/search/normalizer";
import type { NormalizedResult } from "@/lib/types/search";
import type { PlatformPost } from "@/lib/types/trending";
import { ProviderError } from "@/lib/utils/http";
import type { ProviderContext, ProviderOutcome, SearchProvider } from "./types";

/**
 * Topic-search sources for YouTube, TikTok and Facebook. They reuse the
 * platform clients used by the trending feeds.
 */

export function postToRaw(p: PlatformPost): RawResultInput {
  return {
    source: p.platform,
    url: p.url,
    title: p.title,
    snippet: p.text ?? "",
    author: p.author,
    authorHandle: p.authorHandle,
    publishedAt: p.publishedAt,
    engagement: p.metrics,
    imageUrl: p.thumbnailUrl,
    hashtags: p.hashtags,
    discoveryMethod: p.dataSource,
  };
}

function toResults(posts: PlatformPost[], ctx: ProviderContext): NormalizedResult[] {
  return normalizeMany(posts.map(postToRaw), ctx.now).slice(0, ctx.maxResults);
}

function indexQueries(ctx: ProviderContext, suffix: string): string[] {
  const tag = ctx.expansion.hashtags[0];
  return [ctx.topic, `${ctx.topic} ${suffix}`, ...(tag ? [tag] : [])].slice(0, 3);
}

const INDEX_NOTE = (name: string) =>
  `${name} results are public pages found through a web search index, not the ${name} API. Engagement numbers are not available for them.`;

export class YouTubeSearchProvider implements SearchProvider {
  readonly id = "youtube" as const;
  readonly label = "YouTube";
  readonly unconfiguredMessage = "YouTube search is not configured (YOUTUBE_API_KEY is missing).";

  get timeoutMs() {
    return config.limits.providerTimeoutMs;
  }

  isConfigured(): boolean {
    return !!config.keys.youtube;
  }

  async search(ctx: ProviderContext): Promise<ProviderOutcome> {
    const apiKey = config.keys.youtube;
    if (!apiKey) throw new ProviderError("unconfigured", this.unconfiguredMessage);
    const run = (days: number) =>
      youtubeSearch({
        apiKey,
        query: ctx.topic,
        publishedAfter: new Date(ctx.now.getTime() - days * 86_400_000),
        maxResults: ctx.maxResults,
        timeoutMs: this.timeoutMs,
        signal: ctx.signal,
      });
    const notes = ["Views, likes and comments are YouTube's public statistics (YouTube Data API)."];
    if (ctx.extendedWindow) return { results: toResults(await run(7), ctx), window: "7d", notes };
    const first = await run(3);
    if (first.length >= 5) return { results: toResults(first, ctx), window: "72h", notes };
    const wider = await run(7);
    notes.push("Few videos in the last 72 hours, so the window was widened to 7 days.");
    return { results: toResults(wider.length >= first.length ? wider : first, ctx), window: "7d", notes };
  }
}

export class TikTokSearchProvider implements SearchProvider {
  readonly id = "tiktok" as const;
  readonly label = "TikTok";
  readonly unconfiguredMessage =
    "TikTok search is not configured (needs TIKTOK_CLIENT_KEY/TIKTOK_CLIENT_SECRET for the Research API, or TAVILY_API_KEY for web-index discovery).";

  get timeoutMs() {
    return config.limits.providerTimeoutMs;
  }

  isConfigured(): boolean {
    return config.platforms.tiktokConfigured || !!config.keys.tavily;
  }

  async search(ctx: ProviderContext): Promise<ProviderOutcome> {
    const key = config.keys.tiktokClientKey;
    const secret = config.keys.tiktokClientSecret;
    if (key && secret) {
      const posts = await tiktokQueryVideos({
        clientKey: key,
        clientSecret: secret,
        conditions: [{ field_name: "keyword", operation: "EQ", field_values: [ctx.topic] }],
        startDate: new Date(ctx.now.getTime() - 7 * 86_400_000),
        endDate: ctx.now,
        maxCount: 50,
        timeoutMs: this.timeoutMs,
        signal: ctx.signal,
      });
      posts.sort((a, b) => (b.metrics.views ?? -1) - (a.metrics.views ?? -1));
      return {
        results: toResults(posts, ctx),
        window: "7d",
        notes: ["From the TikTok Research API. New videos can take ~48 hours to appear and counts can lag by up to 10 days."],
      };
    }
    const apiKey = config.keys.tavily;
    if (!apiKey) throw new ProviderError("unconfigured", this.unconfiguredMessage);
    const { posts, errors } = await indexDiscovery("tiktok", indexQueries(ctx, "tiktok"), { apiKey, timeoutMs: this.timeoutMs, signal: ctx.signal });
    const notes = [INDEX_NOTE("TikTok")];
    if (errors.length > 0) notes.push(`${errors.length} of the TikTok queries failed; results may be incomplete.`);
    return { results: toResults(posts, ctx), window: "7d", notes };
  }
}

export class FacebookSearchProvider implements SearchProvider {
  readonly id = "facebook" as const;
  readonly label = "Facebook";
  readonly unconfiguredMessage = "Facebook discovery is not configured (TAVILY_API_KEY is missing).";

  get timeoutMs() {
    return config.limits.providerTimeoutMs;
  }

  isConfigured(): boolean {
    return !!config.keys.tavily;
  }

  async search(ctx: ProviderContext): Promise<ProviderOutcome> {
    const apiKey = config.keys.tavily;
    if (!apiKey) throw new ProviderError("unconfigured", this.unconfiguredMessage);
    const { posts, errors } = await indexDiscovery("facebook", indexQueries(ctx, "video"), { apiKey, timeoutMs: this.timeoutMs, signal: ctx.signal });
    const notes = [
      INDEX_NOTE("Facebook"),
      "Meta offers no public API for searching Facebook posts, so this is the only legitimate option.",
    ];
    if (errors.length > 0) notes.push(`${errors.length} of the Facebook queries failed; results may be incomplete.`);
    return { results: toResults(posts, ctx), window: "7d", notes };
  }
}
