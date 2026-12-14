import "server-only";
import { TRENDING_PLATFORM_LABELS, type PlatformPost, type TrendingPlatform } from "@/lib/types/trending";
import { cleanText, extractHashtags, stableHash } from "@/lib/utils/text";
import { parseFacebookUrl, parseInstagramUrl, parseTikTokUrl } from "@/lib/utils/url";
import { tavilyMultiSearch, type TavilyResult } from "@/lib/search/providers/tavily-client";
import type { ProviderError } from "@/lib/utils/http";

/**
 * Discovery of publicly indexed TikTok / Instagram / Facebook pages through
 * Tavily's web index, restricted to the platform's domain. The platforms are
 * never scraped or contacted. Index results carry NO engagement numbers: we
 * never parse counts out of snippets because they are unverified and stale.
 */

export const INDEX_DOMAINS: Record<Exclude<TrendingPlatform, "youtube">, string[]> = {
  tiktok: ["tiktok.com"],
  instagram: ["instagram.com"],
  facebook: ["facebook.com", "fb.watch"],
};

const GENERIC_TITLE_RE = /^(tiktok|instagram|facebook|log in|login|sign up|watch)\b.{0,20}$/i;

function stripPlatformSuffix(title: string | null | undefined): string | null {
  if (!title) return null;
  const t = title
    .replace(/\s*[|•-]\s*(TikTok|Instagram|Facebook)\s*$/i, "")
    .replace(/\s*\|\s*Facebook.*$/i, "")
    .trim();
  return cleanText(t, 220) || null;
}

export function mapIndexResult(platform: Exclude<TrendingPlatform, "youtube">, r: TavilyResult): PlatformPost | null {
  let url: string;
  let author: string | null = null;
  let handle: string | null = null;
  let hashtags: string[] = [];
  if (platform === "tiktok") {
    const info = parseTikTokUrl(r.url);
    if (!info) return null;
    url = info.canonical;
    handle = info.username;
    author = handle ? `@${handle}` : null;
    if (info.kind === "tag") hashtags = [`#${info.key}`];
  } else if (platform === "instagram") {
    const info = parseInstagramUrl(r.url);
    if (!info) return null;
    url = info.canonical;
    handle = info.username;
    author = handle ? `@${handle}` : null;
    if (info.kind === "tag") hashtags = [`#${info.key}`];
  } else {
    const info = parseFacebookUrl(r.url);
    if (!info) return null;
    url = info.canonical;
    author = info.page;
  }
  const title = stripPlatformSuffix(r.title);
  if (title && GENERIC_TITLE_RE.test(title) && hashtags.length === 0) return null;
  const text = cleanText(r.content, 300) || null;
  if (!title && !text) return null;
  return {
    platform,
    id: `${platform}_idx_${stableHash(url)}`,
    url,
    title: title ?? (hashtags[0] ? `${hashtags[0]} on ${platform}` : null),
    text,
    author,
    authorHandle: handle,
    publishedAt: r.published_date ?? null,
    thumbnailUrl: null,
    durationSeconds: null,
    metrics: { views: null, likes: null, comments: null, shares: null },
    hashtags: [...new Set([...hashtags, ...extractHashtags(`${r.title ?? ""} ${r.content ?? ""}`)])].slice(0, 8),
    dataSource: "web_index",
  };
}

export async function indexDiscovery(
  platform: Exclude<TrendingPlatform, "youtube">,
  queries: string[],
  opts: { apiKey: string; timeoutMs: number; signal?: AbortSignal; maxPerQuery?: number },
): Promise<{ posts: PlatformPost[]; errors: ProviderError[] }> {
  const { results, errors } = await tavilyMultiSearch(
    opts.apiKey,
    queries.map((query) => ({
      query,
      topic: "general" as const,
      max_results: opts.maxPerQuery ?? 10,
      include_domains: INDEX_DOMAINS[platform],
      include_published_date: true,
      time_range: "week" as const,
    })),
    { timeoutMs: opts.timeoutMs, signal: opts.signal, providerName: `${TRENDING_PLATFORM_LABELS[platform]} discovery (web index)` },
  );
  const seen = new Set<string>();
  const posts: PlatformPost[] = [];
  const ordered = [...results].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  for (const r of ordered) {
    const p = mapIndexResult(platform, r);
    if (!p || seen.has(p.url)) continue;
    seen.add(p.url);
    posts.push(p);
  }
  return { posts, errors };
}
