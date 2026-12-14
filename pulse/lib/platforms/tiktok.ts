import "server-only";
import { z } from "zod";
import type { PlatformPost } from "@/lib/types/trending";
import { postJson, ProviderError } from "@/lib/utils/http";
import { cleanText, extractHashtags } from "@/lib/utils/text";
import { tiktokVideoUrl } from "@/lib/utils/url";

/**
 * TikTok Research API client (https://developers.tiktok.com/products/research-api/).
 * Access is restricted by TikTok to approved (mostly academic / non-profit)
 * researchers; commercial apps are generally not eligible. When credentials
 * are not configured Pulse falls back to web-index discovery with no numbers.
 *
 * - Token: POST /v2/oauth/token/ (client_credentials), valid ~2 hours.
 * - Query: POST /v2/research/video/query/?fields=... with a query object.
 * Data lag: new videos can take up to ~48h to appear and counts can be up to
 * ~10 days stale. The UI says so.
 */

export const TIKTOK_TOKEN_ENDPOINT = "https://open.tiktokapis.com/v2/oauth/token/";
export const TIKTOK_VIDEO_QUERY_ENDPOINT = "https://open.tiktokapis.com/v2/research/video/query/";
const PROVIDER = "TikTok Research API";

export const TIKTOK_FIELDS = [
  "id",
  "video_description",
  "create_time",
  "region_code",
  "share_count",
  "view_count",
  "like_count",
  "comment_count",
  "hashtag_names",
  "username",
  "video_duration",
] as const;

const tokenSchema = z.object({ access_token: z.string().min(1), expires_in: z.number().optional() }).passthrough();

const videoSchema = z
  .object({
    id: z.union([z.string(), z.number()]),
    video_description: z.string().nullish(),
    create_time: z.number().nullish(),
    region_code: z.string().nullish(),
    share_count: z.number().nullish(),
    view_count: z.number().nullish(),
    like_count: z.number().nullish(),
    comment_count: z.number().nullish(),
    hashtag_names: z.array(z.string()).nullish(),
    username: z.string().nullish(),
    video_duration: z.number().nullish(),
  })
  .passthrough();

const queryResponseSchema = z
  .object({
    data: z.object({ videos: z.array(z.unknown()).default([]) }).passthrough().nullish(),
    error: z.object({ code: z.string().nullish(), message: z.string().nullish() }).passthrough().nullish(),
  })
  .passthrough();

export interface TikTokCondition {
  field_name: string;
  operation: "EQ" | "IN" | "GT" | "GTE" | "LT" | "LTE";
  field_values: string[];
}

interface Creds {
  clientKey: string;
  clientSecret: string;
}

let cachedToken: { token: string; expiresAt: number; key: string } | null = null;

export function resetTikTokTokenForTesting(): void {
  cachedToken = null;
}

async function getAccessToken(creds: Creds, timeoutMs: number, signal?: AbortSignal): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.key === creds.clientKey && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }
  const json = await postJson({
    url: TIKTOK_TOKEN_ENDPOINT,
    form: true,
    body: { client_key: creds.clientKey, client_secret: creds.clientSecret, grant_type: "client_credentials" },
    headers: { "Cache-Control": "no-cache" },
    timeoutMs,
    signal,
    providerName: PROVIDER,
  });
  const parsed = tokenSchema.safeParse(json);
  if (!parsed.success) {
    // TikTok answers bad credentials with a JSON error body.
    throw new ProviderError("auth", `${PROVIDER} rejected the configured client credentials.`);
  }
  cachedToken = {
    token: parsed.data.access_token,
    expiresAt: now + Math.max(60, parsed.data.expires_in ?? 7_200) * 1000,
    key: creds.clientKey,
  };
  return cachedToken.token;
}

/** YYYYMMDD in UTC. */
export function tiktokDate(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function mapTikTokVideo(raw: unknown): PlatformPost | null {
  const parsed = videoSchema.safeParse(raw);
  if (!parsed.success) return null;
  const v = parsed.data;
  const id = String(v.id);
  if (!/^\d{5,25}$/.test(id) || !v.username || !/^[A-Za-z0-9._]{1,30}$/.test(v.username)) return null;
  const description = cleanText(v.video_description, 300) || null;
  const tags = (v.hashtag_names ?? []).map((t) => t.replace(/[^\p{L}\p{N}_]/gu, "")).filter((t) => t.length >= 2 && t.length <= 50);
  const hashtags = [...new Set([...tags.map((t) => `#${t}`), ...extractHashtags(description ?? "")])].slice(0, 8);
  const count = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);
  return {
    platform: "tiktok",
    id,
    url: tiktokVideoUrl(v.username, id),
    title: description,
    text: null,
    author: `@${v.username}`,
    authorHandle: v.username,
    publishedAt: typeof v.create_time === "number" ? new Date(v.create_time * 1000).toISOString() : null,
    thumbnailUrl: null, // not provided by the Research API
    durationSeconds: count(v.video_duration),
    metrics: {
      views: count(v.view_count),
      likes: count(v.like_count),
      comments: count(v.comment_count),
      shares: count(v.share_count),
    },
    hashtags,
    dataSource: "platform_api",
  };
}

export async function tiktokQueryVideos(
  opts: Creds & {
    conditions: TikTokCondition[];
    startDate: Date;
    endDate: Date;
    maxCount: number;
    timeoutMs: number;
    signal?: AbortSignal;
  },
): Promise<PlatformPost[]> {
  const token = await getAccessToken(opts, opts.timeoutMs, opts.signal);
  const url = `${TIKTOK_VIDEO_QUERY_ENDPOINT}?fields=${TIKTOK_FIELDS.join(",")}`;
  const json = await postJson({
    url,
    headers: { Authorization: `Bearer ${token}` },
    bigIntKeys: ["id"],
    body: {
      query: { and: opts.conditions },
      start_date: tiktokDate(opts.startDate),
      end_date: tiktokDate(opts.endDate),
      max_count: Math.min(100, Math.max(1, opts.maxCount)),
      is_random: false,
    },
    timeoutMs: opts.timeoutMs,
    signal: opts.signal,
    providerName: PROVIDER,
  });
  const parsed = queryResponseSchema.safeParse(json);
  if (!parsed.success) throw new ProviderError("invalid_response", `${PROVIDER} returned an unexpected response.`);
  const code = parsed.data.error?.code;
  if (code && code !== "ok") {
    if (/access_token|scope|permission/i.test(code)) {
      throw new ProviderError("auth", `${PROVIDER} denied access. The app may lack the research.data.basic scope.`);
    }
    if (/rate_limit/i.test(code)) throw new ProviderError("rate_limit", `${PROVIDER} daily request limit reached.`);
    throw new ProviderError("upstream", `${PROVIDER} could not complete the query.`);
  }
  const out: PlatformPost[] = [];
  for (const raw of parsed.data.data?.videos ?? []) {
    const post = mapTikTokVideo(raw);
    if (post) out.push(post);
  }
  return out;
}
