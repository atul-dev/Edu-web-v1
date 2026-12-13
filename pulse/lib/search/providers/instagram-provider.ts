import "server-only";
import { config } from "@/lib/config";
import type { NormalizedResult } from "@/lib/types/search";
import { normalizeMany, type RawResultInput } from "@/lib/search/normalizer";
import { parseInstagramUrl } from "@/lib/utils/url";
import { ProviderError } from "@/lib/utils/http";
import { tavilyMultiSearch, type TavilyResult, type TavilySearchParams } from "./tavily-client";
import type { ProviderContext, ProviderOutcome, SearchProvider } from "./types";

/**
 * Instagram has no public API for searching trending content. Pulse therefore
 * discovers *publicly indexed* Instagram posts, reels and hashtag pages through
 * Tavily's web index, restricted to instagram.com. Instagram itself is never
 * scraped or contacted. Coverage is partial by nature and labelled as such.
 */

const GENERIC_TITLE_RE = /^(instagram|login|log in|sign up)\b|•\s*instagram photos and videos$/i;

/** "Some Name on Instagram: "caption"" / "@handle • Instagram reel" */
function authorFromTitle(title: string | null | undefined): { author: string | null; handle: string | null } {
  if (!title) return { author: null, handle: null };
  const on = /^(.{1,60}?)\s+on Instagram\b/i.exec(title);
  const handle = /\(@([A-Za-z0-9._]{1,30})\)/.exec(title) ?? /^@([A-Za-z0-9._]{1,30})\b/.exec(title);
  return { author: on ? on[1].replace(/\s*\(@[^)]*\)\s*$/, "").trim() : null, handle: handle ? handle[1] : null };
}

export function mapInstagramResults(results: TavilyResult[], now: Date): NormalizedResult[] {
  const inputs: RawResultInput[] = [];
  for (const r of results) {
    const info = parseInstagramUrl(r.url);
    if (!info) continue; // login pages, profile roots, generic explore pages
    if (r.title && GENERIC_TITLE_RE.test(r.title.trim()) && info.kind !== "tag") continue;
    const { author, handle } = authorFromTitle(r.title);
    const title =
      info.kind === "tag"
        ? `#${info.key} on Instagram`
        : r.title?.replace(/\s*[•|-]\s*Instagram.*$/i, "").trim() || null;
    inputs.push({
      source: "instagram",
      url: info.canonical,
      title,
      snippet: r.content,
      author: author ?? (info.username ? `@${info.username}` : handle ? `@${handle}` : null),
      authorHandle: handle ?? info.username,
      publishedAt: r.published_date,
      hashtags: info.kind === "tag" ? [`#${info.key}`] : [],
      discoveryMethod: "web_index",
      providerScore: r.score,
    });
  }
  return normalizeMany(inputs, now);
}

export class InstagramSearchProvider implements SearchProvider {
  readonly id = "instagram" as const;
  readonly label = "Instagram";
  readonly unconfiguredMessage =
    "Instagram discovery is not configured (TAVILY_API_KEY is missing). Pulse discovers public Instagram posts through a web index.";

  get timeoutMs() {
    return config.limits.providerTimeoutMs;
  }

  isConfigured(): boolean {
    return !!config.keys.tavily;
  }

  async search(ctx: ProviderContext): Promise<ProviderOutcome> {
    const apiKey = config.keys.tavily;
    if (!apiKey) throw new ProviderError("unconfigured", this.unconfiguredMessage);

    const tag = ctx.expansion.hashtags[0]?.replace(/^#/, "");
    const queryTexts = [
      `${ctx.topic} instagram post`,
      `${ctx.topic} reel`,
      ...(tag ? [`#${tag}`] : []),
    ].slice(0, 3);

    const base: Omit<TavilySearchParams, "query"> = {
      topic: "general",
      max_results: 10,
      include_domains: ["instagram.com"],
      include_published_date: true,
      time_range: "week",
    };
    const { results, errors } = await tavilyMultiSearch(
      apiKey,
      queryTexts.map((query) => ({ ...base, query })),
      { timeoutMs: this.timeoutMs, signal: ctx.signal, providerName: "Instagram discovery (Tavily)" },
    );

    const seen = new Set<string>();
    const mapped = mapInstagramResults(results, ctx.now).filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    });

    const notes = [
      "Instagram results are public posts found through a web search index, not the Instagram API. Coverage is partial and dates are often unavailable.",
    ];
    if (errors.length > 0) notes.push(`${errors.length} of the Instagram queries failed; results may be incomplete.`);

    return {
      results: mapped.sort((a, b) => (b.providerScore ?? 0) - (a.providerScore ?? 0)).slice(0, ctx.maxResults),
      window: "7d",
      notes,
    };
  }
}
