import "server-only";
import { config } from "@/lib/config";
import type { NormalizedResult, SearchWindow } from "@/lib/types/search";
import { normalizeMany, type RawResultInput } from "@/lib/search/normalizer";
import { canonicalizeUrl, parseSafeUrl } from "@/lib/utils/url";
import { ageHours, utcDateString, WINDOW_HOURS, WINDOW_LABELS } from "@/lib/utils/time";
import { ProviderError } from "@/lib/utils/http";
import { firstImageUrl, tavilyMultiSearch, type TavilyResult, type TavilySearchParams } from "./tavily-client";
import type { ProviderContext, ProviderOutcome, SearchProvider } from "./types";

/** Domains whose content is covered by dedicated providers or is not news. */
const EXCLUDED_DOMAINS = ["instagram.com", "x.com", "twitter.com", "pinterest.com"];

/** Generic listing pages (tags, categories, search pages, home pages). */
const GENERIC_PATH_RE =
  /^\/(?:(?:[a-z]{2}(?:-[a-z]{2})?)\/)?(?:tags?|topics?|category|categories|search|author|authors|section|hub|live-updates?)(?:\/[^/]+)?\/?$/i;

export function isGenericPage(rawUrl: string): boolean {
  const url = parseSafeUrl(rawUrl);
  if (!url) return true;
  const path = url.pathname;
  if (path === "/" || path === "") return true;
  if (GENERIC_PATH_RE.test(path)) return true;
  if (url.searchParams.has("s") || url.searchParams.has("q")) return true;
  return false;
}

interface WindowStep {
  window: SearchWindow;
  params: (now: Date) => Partial<TavilySearchParams>;
}

const WINDOW_STEPS: WindowStep[] = [
  { window: "24h", params: () => ({ time_range: "day" }) },
  { window: "72h", params: (now) => ({ start_date: utcDateString(now, 3) }) },
  { window: "7d", params: () => ({ time_range: "week" }) },
];

/** Minimum unique results before we stop widening the window. */
const MIN_RESULTS = 8;

export function mapWebResults(results: TavilyResult[], window: SearchWindow, now: Date): NormalizedResult[] {
  const inputs: RawResultInput[] = [];
  for (const r of results) {
    if (isGenericPage(r.url)) continue;
    const domain = parseSafeUrl(r.url)?.hostname.toLowerCase() ?? "";
    if (EXCLUDED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) continue;
    inputs.push({
      source: "web",
      url: r.url,
      title: r.title,
      snippet: r.content,
      publishedAt: r.published_date,
      imageUrl: firstImageUrl(r.images),
      discoveryMethod: "web_index",
      providerScore: r.score,
    });
  }
  // Drop articles whose known publication date falls outside the window
  // (with one day of slack), so old stories are never presented as new.
  const maxAge = WINDOW_HOURS[window] + 24;
  return normalizeMany(inputs, now).filter((r) => {
    const age = ageHours(r.publishedAt, now);
    return age === null || age <= maxAge;
  });
}

export class WebSearchProvider implements SearchProvider {
  readonly id = "web" as const;
  readonly label = "Web";
  readonly unconfiguredMessage = "Web search is not configured (TAVILY_API_KEY is missing).";

  get timeoutMs() {
    return config.limits.providerTimeoutMs;
  }

  isConfigured(): boolean {
    return !!config.keys.tavily;
  }

  async search(ctx: ProviderContext): Promise<ProviderOutcome> {
    const apiKey = config.keys.tavily;
    if (!apiKey) throw new ProviderError("unconfigured", this.unconfiguredMessage);

    const queries = ctx.expansion.queries.slice(0, 3);
    const perQuery = Math.min(10, Math.max(5, Math.ceil((ctx.maxResults * 1.5) / queries.length)));
    const steps = ctx.extendedWindow ? WINDOW_STEPS.slice(2) : WINDOW_STEPS;

    const byKey = new Map<string, NormalizedResult>();
    const notes: string[] = [];
    let usedWindow: SearchWindow = steps[0].window;
    let partialFailures = 0;

    for (const step of steps) {
      if (ctx.signal.aborted) throw new ProviderError("aborted", "The search was cancelled.");
      usedWindow = step.window;
      const extra = step.params(ctx.now);
      const requests: TavilySearchParams[] = queries.map((query) => ({
        query,
        topic: "news",
        max_results: perQuery,
        include_images: true,
        include_published_date: true,
        exclude_domains: EXCLUDED_DOMAINS,
        ...extra,
      }));
      // In the widest window also run one general (non-news) query so that
      // topics with little news coverage (e.g. sneakers) still find discussion.
      if (step.window === "7d") {
        requests.push({
          query: ctx.topic,
          topic: "general",
          max_results: perQuery,
          include_images: true,
          include_published_date: true,
          exclude_domains: EXCLUDED_DOMAINS,
          time_range: "week",
        });
      }
      const { results, errors } = await tavilyMultiSearch(apiKey, requests, {
        timeoutMs: this.timeoutMs,
        signal: ctx.signal,
        providerName: "Web search (Tavily)",
      });
      partialFailures += errors.length;
      for (const r of mapWebResults(results, step.window, ctx.now)) {
        const key = canonicalizeUrl(r.url);
        if (!byKey.has(key)) byKey.set(key, r);
      }
      if (byKey.size >= MIN_RESULTS) break;
    }

    if (usedWindow !== steps[0].window) {
      notes.push(`Few results in the ${WINDOW_LABELS[steps[0].window]}; search widened to the ${WINDOW_LABELS[usedWindow]}.`);
    }
    if (partialFailures > 0) {
      notes.push(`${partialFailures} of the web queries failed; results may be incomplete.`);
    }

    const results = [...byKey.values()]
      .sort((a, b) => (b.providerScore ?? 0) - (a.providerScore ?? 0))
      .slice(0, ctx.maxResults);
    return { results, window: usedWindow, notes };
  }
}
