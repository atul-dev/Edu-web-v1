import type { NormalizedResult, SearchWindow, SourceId, TopicExpansion } from "@/lib/types/search";

export interface ProviderContext {
  topic: string;
  expansion: TopicExpansion;
  /** Start at the 7-day window (user explicitly asked for a wider period). */
  extendedWindow: boolean;
  signal: AbortSignal;
  now: Date;
  maxResults: number;
}

export interface ProviderOutcome {
  results: NormalizedResult[];
  window: SearchWindow;
  notes: string[];
}

/**
 * Contract every search source implements. Adding a new source means adding
 * a module that implements this interface and registering it in the
 * orchestrator; nothing else needs to change.
 */
export interface SearchProvider {
  readonly id: SourceId;
  readonly label: string;
  /** Message shown when the provider's credentials are missing. */
  readonly unconfiguredMessage: string;
  /** Timeout for the whole provider call, including window fallbacks. */
  readonly timeoutMs: number;
  isConfigured(): boolean;
  /** Throws ProviderError on failure. */
  search(ctx: ProviderContext): Promise<ProviderOutcome>;
}
