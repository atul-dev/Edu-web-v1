import "server-only";
import { z } from "zod";
import type { PlatformPost } from "@/lib/types/trending";
import { getJson, ProviderError } from "@/lib/utils/http";
import { cleanText, extractHashtags } from "@/lib/utils/text";
import { safeHttpsUrl, youtubeVideoUrl } from "@/lib/utils/url";

/**
 * YouTube Data API v3 client. Only documented endpoints and parameters:
 * - videos.list (chart=mostPopular or id=...), 1 quota unit per call;
 * - search.list (q, type=video, order, publishedAfter, regionCode), which has
 *   its own small daily quota (100 calls/day by default).
 * The API key travels in the query string as documented, so URLs built here
 * are never logged and never included in errors.
 */

export const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const PROVIDER = "YouTube Data API";

const countString = z.union([z.string(), z.number()]).nullish();

const thumbnailsSchema = z
  .record(z.string(), z.object({ url: z.string() }).passthrough())
  .nullish();

const videoSchema = z
  .object({
    id: z.string(),
    snippet: z
      .object({
        publishedAt: z.string().nullish(),
        title: z.string().nullish(),
        description: z.string().nullish(),
        channelTitle: z.string().nullish(),
        channelId: z.string().nullish(),
        tags: z.array(z.string()).nullish(),
        thumbnails: thumbnailsSchema,
        liveBroadcastContent: z.string().nullish(),
      })
      .passthrough()
      .nullish(),
    statistics: z
      .object({ viewCount: countString, likeCount: countString, commentCount: countString })
      .passthrough()
      .nullish(),
    contentDetails: z.object({ duration: z.string().nullish() }).passthrough().nullish(),
  })
  .passthrough();

const videoListSchema = z.object({ items: z.array(z.unknown()).default([]) }).passthrough();
const searchListSchema = z
  .object({
    items: z
      .array(z.object({ id: z.object({ videoId: z.string().nullish() }).passthrough() }).passthrough())
      .default([]),
  })
  .passthrough();

type YouTubeVideo = z.infer<typeof videoSchema>;

interface CallOpts {
  apiKey: string;
  timeoutMs: number;
  signal?: AbortSignal;
}

function toCount(raw: unknown): number | null {
  const n = typeof raw === "string" ? Number(raw) : typeof raw === "number" ? raw : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

/** ISO-8601 duration (PT1H2M3S) to seconds. */
export function parseIsoDuration(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(raw);
  if (!m) return null;
  const [, d, h, min, s] = m.map((v) => (v ? Number(v) : 0));
  return d * 86_400 + h * 3_600 + min * 60 + s;
}

function bestThumbnail(thumbnails: Record<string, { url: string }> | null | undefined): string | null {
  if (!thumbnails) return null;
  for (const size of ["high", "medium", "standard", "default", "maxres"]) {
    const url = safeHttpsUrl(thumbnails[size]?.url);
    if (url) return url;
  }
  return null;
}

export function mapYouTubeVideo(v: YouTubeVideo): PlatformPost | null {
  const s = v.snippet;
  const title = cleanText(s?.title, 220) || null;
  if (!title || !/^[\w-]{6,20}$/.test(v.id)) return null;
  const description = cleanText(s?.description, 400) || null;
  const tagHashtags = (s?.tags ?? [])
    .map((t) => t.replace(/[^\p{L}\p{N}_]/gu, ""))
    .filter((t) => t.length >= 2 && t.length <= 50)
    .map((t) => `#${t}`);
  const hashtags = [...new Set([...extractHashtags(`${title} ${s?.description ?? ""}`), ...tagHashtags.slice(0, 5)])].slice(0, 8);
  return {
    platform: "youtube",
    id: v.id,
    url: youtubeVideoUrl(v.id),
    title,
    text: description,
    author: cleanText(s?.channelTitle, 80) || null,
    authorHandle: null,
    publishedAt: s?.publishedAt ?? null,
    thumbnailUrl: bestThumbnail(s?.thumbnails),
    durationSeconds: parseIsoDuration(v.contentDetails?.duration),
    metrics: {
      views: toCount(v.statistics?.viewCount),
      likes: toCount(v.statistics?.likeCount), // null when the creator hides likes
      comments: toCount(v.statistics?.commentCount), // null when comments are disabled
      shares: null, // not exposed by the YouTube Data API
    },
    hashtags,
    dataSource: "platform_api",
  };
}

function parseVideos(json: unknown): PlatformPost[] {
  const list = videoListSchema.safeParse(json);
  if (!list.success) throw new ProviderError("invalid_response", `${PROVIDER} returned an unexpected response.`);
  const out: PlatformPost[] = [];
  for (const raw of list.data.items) {
    const v = videoSchema.safeParse(raw);
    if (!v.success) continue;
    const post = mapYouTubeVideo(v.data);
    if (post) out.push(post);
  }
  return out;
}

const VIDEO_PARTS = "snippet,statistics,contentDetails";

/** The platform's own "Trending"/most-popular chart for a region. */
export async function youtubeMostPopular(
  opts: CallOpts & { regionCode: string; maxResults: number },
): Promise<PlatformPost[]> {
  const url = new URL(`${YOUTUBE_API_BASE}/videos`);
  url.searchParams.set("part", VIDEO_PARTS);
  url.searchParams.set("chart", "mostPopular");
  url.searchParams.set("regionCode", opts.regionCode);
  url.searchParams.set("maxResults", String(Math.min(50, Math.max(1, opts.maxResults))));
  url.searchParams.set("key", opts.apiKey);
  const json = await getJson({ url: url.toString(), headers: {}, timeoutMs: opts.timeoutMs, signal: opts.signal, providerName: PROVIDER });
  return parseVideos(json);
}

/** Statistics for up to 50 video ids. */
export async function youtubeVideosById(opts: CallOpts & { ids: string[] }): Promise<PlatformPost[]> {
  const ids = [...new Set(opts.ids)].filter((id) => /^[\w-]{6,20}$/.test(id)).slice(0, 50);
  if (ids.length === 0) return [];
  const url = new URL(`${YOUTUBE_API_BASE}/videos`);
  url.searchParams.set("part", VIDEO_PARTS);
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("key", opts.apiKey);
  const json = await getJson({ url: url.toString(), headers: {}, timeoutMs: opts.timeoutMs, signal: opts.signal, providerName: PROVIDER });
  const posts = parseVideos(json);
  const order = new Map(ids.map((id, i) => [id, i]));
  return posts.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** Topic search (search.list) followed by videos.list for real statistics. */
export async function youtubeSearch(
  opts: CallOpts & { query: string; publishedAfter: Date; maxResults: number; regionCode?: string },
): Promise<PlatformPost[]> {
  const url = new URL(`${YOUTUBE_API_BASE}/search`);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("q", opts.query);
  url.searchParams.set("order", "relevance");
  url.searchParams.set("publishedAfter", opts.publishedAfter.toISOString());
  url.searchParams.set("maxResults", String(Math.min(50, Math.max(1, opts.maxResults))));
  if (opts.regionCode) url.searchParams.set("regionCode", opts.regionCode);
  url.searchParams.set("key", opts.apiKey);
  const json = await getJson({ url: url.toString(), headers: {}, timeoutMs: opts.timeoutMs, signal: opts.signal, providerName: PROVIDER });
  const parsed = searchListSchema.safeParse(json);
  if (!parsed.success) throw new ProviderError("invalid_response", `${PROVIDER} returned an unexpected response.`);
  const ids = parsed.data.items.map((i) => i.id.videoId).filter((id): id is string => !!id);
  return youtubeVideosById({ ...opts, ids });
}
