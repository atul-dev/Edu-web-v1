import "server-only";
import { z } from "zod";
import type { PlatformPost } from "@/lib/types/trending";
import type { Cache } from "@/lib/cache/cache";
import { getJson, ProviderError } from "@/lib/utils/http";
import { cleanText, extractHashtags } from "@/lib/utils/text";
import { parseInstagramUrl } from "@/lib/utils/url";

/**
 * Instagram Graph API hashtag search (official, requires a Business/Creator
 * account, the instagram_basic permission and the "Instagram Public Content
 * Access" feature granted through Meta App Review).
 *
 * - GET /ig_hashtag_search?user_id=&q=  -> hashtag id
 * - GET /{hashtag-id}/top_media?user_id=&fields=...
 *
 * Meta allows 30 unique hashtags per account per rolling 7 days, so hashtag
 * ids are cached for 7 days and only a small configured set is queried.
 * The API returns like and comment counts (likes are omitted when the owner
 * hides them). It does not expose view counts, usernames or share counts.
 */

const PROVIDER = "Instagram Graph API";
const HASHTAG_ID_TTL_SECONDS = 7 * 24 * 3_600;

const hashtagSearchSchema = z.object({ data: z.array(z.object({ id: z.string() }).passthrough()).default([]) }).passthrough();
const mediaSchema = z
  .object({
    id: z.string(),
    caption: z.string().nullish(),
    media_type: z.string().nullish(),
    permalink: z.string().nullish(),
    timestamp: z.string().nullish(),
    like_count: z.number().nullish(),
    comments_count: z.number().nullish(),
  })
  .passthrough();
const mediaListSchema = z.object({ data: z.array(z.unknown()).default([]) }).passthrough();

export interface GraphOpts {
  accessToken: string;
  userId: string;
  version: string;
  timeoutMs: number;
  signal?: AbortSignal;
  cache?: Cache;
}

function graphUrl(version: string, path: string, params: Record<string, string>, accessToken: string): string {
  const url = new URL(`https://graph.facebook.com/${version}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", accessToken);
  return url.toString();
}

export async function instagramHashtagId(opts: GraphOpts & { hashtag: string }): Promise<string | null> {
  const tag = opts.hashtag.replace(/^#/, "").toLowerCase();
  const key = `pulse:ighashtag:v1:${tag}`;
  const cached = await opts.cache?.get<string>(key);
  if (cached) return cached;
  const json = await getJson({
    url: graphUrl(opts.version, "ig_hashtag_search", { user_id: opts.userId, q: tag }, opts.accessToken),
    headers: {},
    timeoutMs: opts.timeoutMs,
    signal: opts.signal,
    providerName: PROVIDER,
  });
  const parsed = hashtagSearchSchema.safeParse(json);
  if (!parsed.success) throw new ProviderError("invalid_response", `${PROVIDER} returned an unexpected response.`);
  const id = parsed.data.data[0]?.id ?? null;
  if (id && /^\d{3,30}$/.test(id)) {
    await opts.cache?.set(key, id, HASHTAG_ID_TTL_SECONDS);
    return id;
  }
  return null;
}

export function mapInstagramMedia(raw: unknown, hashtag: string): PlatformPost | null {
  const parsed = mediaSchema.safeParse(raw);
  if (!parsed.success) return null;
  const m = parsed.data;
  const info = m.permalink ? parseInstagramUrl(m.permalink) : null;
  if (!info || info.kind === "tag") return null;
  const caption = cleanText(m.caption, 300) || null;
  const count = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);
  return {
    platform: "instagram",
    id: m.id,
    url: info.canonical,
    title: caption,
    text: null,
    author: null, // not returned for hashtag media
    authorHandle: null,
    publishedAt: m.timestamp ?? null,
    thumbnailUrl: null,
    durationSeconds: null,
    metrics: { views: null, likes: count(m.like_count), comments: count(m.comments_count), shares: null },
    hashtags: [...new Set([`#${hashtag}`, ...extractHashtags(m.caption ?? "")])].slice(0, 8),
    dataSource: "platform_api",
  };
}

export async function instagramTopMedia(opts: GraphOpts & { hashtag: string; limit: number }): Promise<PlatformPost[]> {
  const id = await instagramHashtagId(opts);
  if (!id) return [];
  const json = await getJson({
    url: graphUrl(
      opts.version,
      `${id}/top_media`,
      {
        user_id: opts.userId,
        fields: "id,caption,media_type,permalink,timestamp,like_count,comments_count",
        limit: String(Math.min(50, Math.max(1, opts.limit))),
      },
      opts.accessToken,
    ),
    headers: {},
    timeoutMs: opts.timeoutMs,
    signal: opts.signal,
    providerName: PROVIDER,
  });
  const parsed = mediaListSchema.safeParse(json);
  if (!parsed.success) throw new ProviderError("invalid_response", `${PROVIDER} returned an unexpected response.`);
  const tag = opts.hashtag.replace(/^#/, "").toLowerCase();
  return parsed.data.data.map((m) => mapInstagramMedia(m, tag)).filter((p): p is PlatformPost => !!p);
}
