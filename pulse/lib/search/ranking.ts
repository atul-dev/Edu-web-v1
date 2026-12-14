import type { Engagement, NormalizedResult, SearchResult, TopicExpansion } from "@/lib/types/search";
import { ageHours } from "@/lib/utils/time";
import { tokenize } from "@/lib/utils/text";
import type { DedupedResult } from "./deduplicator";

/**
 * Ranking priorities (highest first): topic relevance, recency, engagement,
 * content quality, source credibility. Relevance carries the most weight so a
 * fresh but irrelevant post cannot outrank an important relevant discussion.
 */
export const WEIGHTS = { relevance: 0.5, freshness: 0.22, engagement: 0.14, quality: 0.14 } as const;

/** Freshness half-life in hours: a 24h-old item scores 0.5. */
const HALF_LIFE_HOURS = 24;
/** Neutral freshness for items with no reliable date (not rewarded, not erased). */
export const UNKNOWN_DATE_FRESHNESS = 0.2;

export function freshnessScore(publishedAt: string | null, now: Date): number {
  const age = ageHours(publishedAt, now);
  if (age === null) return UNKNOWN_DATE_FRESHNESS;
  return Math.pow(0.5, age / HALF_LIFE_HOURS);
}

/** Log-scaled engagement in [0,1]; null when the source reports nothing. */
export function engagementScore(e: Engagement): number | null {
  const { likes, comments, shares, views } = e;
  if (likes === null && comments === null && shares === null && views === null) return null;
  const weighted = (likes ?? 0) + 2 * (comments ?? 0) + 3 * (shares ?? 0) + (views ?? 0) / 100;
  return Math.min(1, Math.log10(1 + weighted) / 5); // 100k weighted interactions ≈ 1.0
}

/** Widely cited, original-reporting outlets get a modest credibility boost. */
const CREDIBLE_DOMAINS = new Set([
  "reuters.com", "apnews.com", "bbc.com", "bbc.co.uk", "nytimes.com", "theguardian.com", "wsj.com",
  "bloomberg.com", "ft.com", "washingtonpost.com", "economist.com", "cnbc.com", "theverge.com",
  "techcrunch.com", "wired.com", "arstechnica.com", "thehindu.com", "indianexpress.com",
  "hindustantimes.com", "timesofindia.indiatimes.com", "ndtv.com", "espncricinfo.com", "espn.com",
  "aljazeera.com", "npr.org", "axios.com", "politico.com", "nature.com", "science.org",
  "variety.com", "hollywoodreporter.com", "ign.com", "polygon.com", "coindesk.com", "vogue.com",
  "gsmarena.com", "engadget.com", "livemint.com", "economictimes.indiatimes.com", "news.ycombinator.com",
  "github.com", "arxiv.org", "openai.com", "anthropic.com", "blog.google", "x.ai", "huggingface.co",
]);

const LOW_QUALITY_PATTERNS = /\b(click here|buy now|free followers|giveaway|promo code|discount code|limited offer|dm (me|us) for|onlyfans|casino|betting tips|crypto signals?)\b/i;

export function qualityScore(r: NormalizedResult): number {
  let score = 0.5;
  if (r.source === "web" && r.domain) {
    const root = r.domain.split(".").slice(-2).join(".");
    if (CREDIBLE_DOMAINS.has(r.domain) || CREDIBLE_DOMAINS.has(root)) score += 0.3;
  }
  const len = (r.snippet?.length ?? 0) + (r.title?.length ?? 0);
  if (len < 40) score -= 0.2;
  else if (len > 140) score += 0.1;
  if (r.hashtags.length >= 6) score -= 0.1; // hashtag stuffing
  if (LOW_QUALITY_PATTERNS.test(`${r.title ?? ""} ${r.snippet}`)) score -= 0.3;
  return Math.min(1, Math.max(0, score));
}

/** Keyword-overlap relevance used when AI scoring is unavailable. */
export function heuristicRelevance(r: NormalizedResult, expansion: TopicExpansion): number {
  const topicTokens = new Set(tokenize(expansion.original));
  const expandedTokens = new Set([
    ...expansion.keywords.flatMap(tokenize),
    ...expansion.hashtags.flatMap(tokenize),
    ...expansion.queries.slice(1).flatMap(tokenize),
  ]);
  const text = new Set(tokenize(`${r.title ?? ""} ${r.snippet} ${r.hashtags.join(" ")}`));
  if (text.size === 0) return 0;
  let topicHits = 0;
  for (const t of topicTokens) if (text.has(t)) topicHits++;
  let expandedHits = 0;
  for (const t of expandedTokens) if (text.has(t) && !topicTokens.has(t)) expandedHits++;
  const topicPart = topicTokens.size ? topicHits / topicTokens.size : 0;
  const expandedPart = Math.min(1, expandedHits / 3);
  const provider = r.providerScore ?? 0.5;
  return Math.min(1, 0.6 * topicPart + 0.25 * expandedPart + 0.15 * provider);
}

export interface RankInput {
  result: DedupedResult;
  /** Relevance in [0,1] (AI-assessed or heuristic). */
  relevance: number;
  summary: string | null;
}

export function scoreResult(input: RankInput, now: Date): SearchResult {
  const { result, relevance, summary } = input;
  const fresh = freshnessScore(result.publishedAt, now);
  const engage = engagementScore(result.engagement);
  const quality = qualityScore(result);

  // When a source reports no engagement, redistribute that weight instead of
  // penalising it (web articles and Instagram index results have none).
  const parts: [number, number][] = [
    [WEIGHTS.relevance, relevance],
    [WEIGHTS.freshness, fresh],
    [WEIGHTS.quality, quality],
  ];
  if (engage !== null) parts.push([WEIGHTS.engagement, engage]);
  const totalWeight = parts.reduce((s, [w]) => s + w, 0);
  let final = parts.reduce((s, [w, v]) => s + w * v, 0) / totalWeight;
  // Strongly irrelevant items are pushed down regardless of other signals.
  if (relevance < 0.35) final *= 0.5;

  return {
    ...result,
    summary,
    relevanceScore: round(relevance),
    freshnessScore: round(fresh),
    engagementScore: engage === null ? null : round(engage),
    qualityScore: round(quality),
    finalScore: round(final),
  };
}

export function rankResults(inputs: RankInput[], now: Date): SearchResult[] {
  return inputs
    .map((i) => scoreResult(i, now))
    .sort((a, b) => b.finalScore - a.finalScore || (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0));
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
