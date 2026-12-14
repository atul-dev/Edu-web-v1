import "server-only";
import { config } from "@/lib/config";
import { getCache, type Cache } from "@/lib/cache/cache";
import { analyzeResults, type AnalysisResult } from "@/lib/ai/result-analyzer";
import type {
  NormalizedResult,
  ProviderStatus,
  SearchResponse,
  SearchStreamEvent,
  SourceId,
  TopicExpansion,
  TrendingSummary,
} from "@/lib/types/search";
import { normalizeTopic } from "@/lib/utils/text";
import { ProviderError, timeoutSignal, withTimeout } from "@/lib/utils/http";
import { deduplicate } from "./deduplicator";
import { heuristicRelevance, rankResults, type RankInput } from "./ranking";
import { expandTopic, type ExpansionResult } from "./topic-expander";
import type { SearchProvider } from "./providers/types";

export const CACHE_VERSION = "v1";

export class SearchBudgetError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Pulse has reached its hourly search budget. Please try again later.");
    this.name = "SearchBudgetError";
  }
}

export interface SearchOptions {
  topic: string;
  extendedWindow?: boolean;
  bypassCache?: boolean;
}

export interface OrchestratorDeps {
  providers: SearchProvider[];
  cache?: Cache;
  now?: () => Date;
  /** Called before any paid upstream work; throw SearchBudgetError to refuse. */
  beforeUncachedSearch?: () => void;
  expand?: (topic: string, signal: AbortSignal) => Promise<ExpansionResult>;
  analyze?: typeof analyzeResults;
}

const PROVIDER_ACTIVITY: Record<SourceId, string> = {
  x: "Searching X...",
  instagram: "Discovering Instagram posts...",
  tiktok: "Finding TikTok videos...",
  youtube: "Searching YouTube...",
  facebook: "Discovering Facebook videos...",
  web: "Searching the web...",
};

/** Relevance below this (AI-assessed) means the result is dropped as irrelevant. */
export const MIN_AI_RELEVANCE = 0.3;

export function searchCacheKey(normalizedTopic: string, extendedWindow: boolean): string {
  return `pulse:search:${CACHE_VERSION}:${extendedWindow ? "7d" : "std"}:${normalizedTopic}`;
}

export function expansionCacheKey(normalizedTopic: string): string {
  return `pulse:expand:${CACHE_VERSION}:${normalizedTopic}`;
}

/** Expansion with its own cache so /api/search/expand and searches share it. */
export async function getExpansion(
  topic: string,
  signal: AbortSignal,
  cache: Cache,
  expand: (topic: string, signal: AbortSignal) => Promise<ExpansionResult> = expandTopic,
): Promise<ExpansionResult> {
  const key = expansionCacheKey(normalizeTopic(topic));
  const cached = await cache.get<TopicExpansion>(key);
  if (cached) return { expansion: { ...cached, original: topic.trim() }, note: null };
  const result = await expand(topic, signal);
  if (result.expansion.method === "ai") await cache.set(key, result.expansion, 3_600);
  return result;
}

function emptyStatus(p: SearchProvider): ProviderStatus {
  return { source: p.id, label: p.label, state: "pending", message: null, resultCount: 0, window: null, notes: [], durationMs: null };
}

/** Bounded, source-balanced candidate set for AI processing. */
export function selectCandidates(bySource: Map<SourceId, NormalizedResult[]>, max: number): NormalizedResult[] {
  const queues = [...bySource.values()].map((list) => [...list]);
  const out: NormalizedResult[] = [];
  while (out.length < max && queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) out.push(next);
      if (out.length >= max) break;
    }
  }
  return out;
}

export async function runSearch(
  options: SearchOptions,
  emit: (event: SearchStreamEvent) => void,
  signal: AbortSignal,
  deps: OrchestratorDeps,
): Promise<SearchResponse> {
  const started = Date.now();
  const now = deps.now?.() ?? new Date();
  const cache = deps.cache ?? getCache();
  const topic = options.topic.trim();
  const normalizedTopic = normalizeTopic(topic);
  const extendedWindow = options.extendedWindow ?? false;
  const cacheKey = searchCacheKey(normalizedTopic, extendedWindow);

  // 1. Cache
  if (!options.bypassCache) {
    const cached = await cache.get<SearchResponse>(cacheKey);
    if (cached) {
      const response: SearchResponse = { ...cached, topic, cached: true };
      emit({ type: "final", response });
      return response;
    }
  }

  deps.beforeUncachedSearch?.();

  // 2. Topic expansion
  emit({ type: "status", stage: "understanding", message: "Understanding your topic..." });
  emit({ type: "status", stage: "expanding", message: "Expanding related searches..." });
  const { expansion, note: expansionNote } = await getExpansion(topic, signal, cache, deps.expand);
  emit({ type: "expansion", expansion });

  // 3. Providers, concurrently, each with its own timeout.
  const statuses = new Map<SourceId, ProviderStatus>(deps.providers.map((p) => [p.id, emptyStatus(p)]));
  const bySource = new Map<SourceId, NormalizedResult[]>();
  const maxResults = config.limits.resultsPerSource;

  const runProvider = async (provider: SearchProvider): Promise<void> => {
    const status = statuses.get(provider.id)!;
    if (!provider.isConfigured()) {
      status.state = "unconfigured";
      status.message = provider.unconfiguredMessage;
      emit({ type: "provider", status: { ...status }, results: [] });
      return;
    }
    emit({ type: "status", stage: "searching", message: PROVIDER_ACTIVITY[provider.id] });
    const t0 = Date.now();
    try {
      const outcome = await withTimeout(
        provider.search({
          topic,
          expansion,
          extendedWindow,
          signal: timeoutSignal(provider.timeoutMs, signal),
          now,
          maxResults,
        }),
        provider.timeoutMs + 1_000,
        `${provider.label} search`,
      );
      status.state = outcome.results.length > 0 ? "success" : "empty";
      status.resultCount = outcome.results.length;
      status.window = outcome.window;
      status.notes = outcome.notes;
      status.message = outcome.results.length > 0 ? null : `${provider.label} returned no matching results for this topic.`;
      bySource.set(provider.id, outcome.results);
    } catch (err) {
      const pe = err instanceof ProviderError ? err : null;
      status.state = pe?.code === "timeout" ? "timeout" : "error";
      status.message = pe?.message ?? `${provider.label} search failed unexpectedly.`;
      if (!pe) console.error(`[pulse] ${provider.id} provider failed:`, err instanceof Error ? err.name : "unknown");
    } finally {
      status.durationMs = Date.now() - t0;
    }
    emit({ type: "provider", status: { ...status }, results: bySource.get(provider.id) ?? [] });
  };

  await Promise.allSettled(deps.providers.map(runProvider));
  if (signal.aborted) throw new ProviderError("aborted", "The search was cancelled.");

  const providers = [...statuses.values()];
  const attempted = providers.filter((p) => p.state !== "unconfigured").length;
  const succeeded = providers.filter((p) => p.state === "success" || p.state === "empty").length;
  const allResults = [...bySource.values()].flat();

  // 4. Deduplicate
  emit({ type: "status", stage: "deduplicating", message: "Removing duplicates..." });
  const candidates = selectCandidates(bySource, config.limits.maxResultsForProcessing);
  const { results: deduped, removed: duplicatesRemoved } = deduplicate(candidates);

  // 5. AI relevance, spam, summaries and trending (one batched call).
  emit({ type: "status", stage: "ranking", message: "Ranking results..." });
  let analysis: AnalysisResult | null = null;
  let aiNote: string | null = expansionNote;
  if (deduped.length > 0) {
    const summaryTimer = setTimeout(
      () => emit({ type: "status", stage: "summarizing", message: "Preparing your trend summary..." }),
      2_500,
    );
    try {
      analysis = await (deps.analyze ?? analyzeResults)(topic, expansion, deduped, signal);
      if (!analysis) aiNote = "AI processing is not configured (no LLM API key); results are ranked by keyword relevance, freshness and engagement.";
    } catch (err) {
      if (signal.aborted) throw new ProviderError("aborted", "The search was cancelled.");
      aiNote = `AI processing failed (${err instanceof Error ? err.message : "unknown error"}); results are ranked heuristically without summaries.`;
    } finally {
      clearTimeout(summaryTimer);
    }
  }

  let spamRemoved = 0;
  let irrelevantRemoved = 0;
  const rankInputs: RankInput[] = [];
  for (const r of deduped) {
    const ai = analysis?.items.get(r.id);
    if (ai?.spam) {
      spamRemoved++;
      continue;
    }
    if (ai && ai.relevance < MIN_AI_RELEVANCE) {
      irrelevantRemoved++;
      continue;
    }
    rankInputs.push({
      result: r,
      relevance: ai ? ai.relevance : heuristicRelevance(r, expansion),
      summary: ai?.summary ?? null,
    });
  }

  emit({ type: "status", stage: "summarizing", message: "Preparing your trend summary..." });
  const results = rankResults(rankInputs, now);

  const trending: TrendingSummary = analysis
    ? results.length < 3
      ? { ...analysis.trending, insufficientEvidence: true, note: analysis.trending.note ?? "Only a few relevant discussions were found, so this overview is limited." }
      : analysis.trending
    : {
        bullets: [],
        insufficientEvidence: true,
        method: "unavailable",
        note: deduped.length === 0 ? "No results were available to summarise." : "The AI trend summary is unavailable for this search.",
      };

  const response: SearchResponse = {
    topic,
    normalizedTopic,
    extendedWindow,
    expansion,
    results,
    providers,
    trending,
    stats: {
      sourcesAttempted: attempted,
      sourcesSucceeded: succeeded,
      totalBeforeProcessing: allResults.length,
      duplicatesRemoved,
      spamRemoved,
      irrelevantRemoved,
      durationMs: Date.now() - started,
    },
    aiProcessing: analysis ? "ai" : "heuristic",
    aiNote,
    cached: false,
    generatedAt: now.toISOString(),
  };

  // 6. Cache: never cache a search where no provider succeeded; cache partial
  // failures (or AI failures) only briefly so they are retried soon.
  if (succeeded > 0) {
    const degraded = providers.some((p) => p.state === "error" || p.state === "timeout") || (!analysis && !!aiNote && aiNote.startsWith("AI processing failed"));
    const ttl = degraded ? config.limits.partialCacheTtlSeconds : config.limits.cacheTtlSeconds;
    await cache.set(cacheKey, response, ttl);
  }

  emit({ type: "status", stage: "done", message: "Done" });
  emit({ type: "final", response });
  return response;
}
