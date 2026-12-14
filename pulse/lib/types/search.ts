/**
 * Shared domain types for Pulse. These types are used on both the server and
 * the client, so they must never contain secrets or server-only values.
 */

export const SOURCE_IDS = ["x", "instagram", "tiktok", "youtube", "facebook", "web"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export const SOURCE_LABELS: Record<SourceId, string> = {
  x: "X",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  facebook: "Facebook",
  web: "Web",
};

/** Search time window that a provider actually used. */
export type SearchWindow = "24h" | "72h" | "7d";

export interface Engagement {
  likes: number | null;
  comments: number | null;
  shares: number | null;
  /** Views are only shown when a provider reports them. */
  views: number | null;
}

/**
 * How a result was discovered:
 * - x_search_api: xAI's X search tool;
 * - platform_api: the platform's own official API (YouTube Data API, Instagram
 *   Graph API hashtag search, TikTok Research API) - engagement is real data;
 * - web_index: publicly indexed pages found through a web search index. These
 *   never carry engagement numbers and the UI must say so.
 */
export type DiscoveryMethod = "x_search_api" | "platform_api" | "web_index";

/** A result as produced by a provider, before any scoring. */
export interface NormalizedResult {
  id: string;
  source: SourceId;
  title: string | null;
  snippet: string;
  url: string;
  author: string | null;
  authorHandle: string | null;
  publishedAt: string | null;
  engagement: Engagement;
  domain: string | null;
  imageUrl: string | null;
  hashtags: string[];
  discoveryMethod: DiscoveryMethod;
  /** Provider-native relevance (0..1) when the provider returns one. */
  providerScore: number | null;
}

/** A fully processed result returned to the client. */
export interface SearchResult extends NormalizedResult {
  summary: string | null;
  relevanceScore: number;
  freshnessScore: number;
  engagementScore: number | null;
  qualityScore: number;
  finalScore: number;
  /** Other domains/outlets that published a near-duplicate of this story. */
  alsoCoveredBy: string[];
}

export type ProviderState =
  | "pending"
  | "success"
  | "empty"
  | "error"
  | "timeout"
  | "unconfigured";

export interface ProviderStatus {
  source: SourceId;
  label: string;
  state: ProviderState;
  /** Safe, user-facing message. Never contains keys or raw upstream errors. */
  message: string | null;
  resultCount: number;
  window: SearchWindow | null;
  /** Transparency notes, e.g. "Expanded to 7 days because 24h had few results". */
  notes: string[];
  durationMs: number | null;
}

export interface TopicExpansion {
  original: string;
  queries: string[];
  keywords: string[];
  hashtags: string[];
  people: string[];
  companies: string[];
  products: string[];
  events: string[];
  method: "ai" | "heuristic";
}

export interface TrendingSummary {
  bullets: string[];
  insufficientEvidence: boolean;
  method: "ai" | "unavailable";
  note: string | null;
}

export interface SearchStats {
  sourcesAttempted: number;
  sourcesSucceeded: number;
  totalBeforeProcessing: number;
  duplicatesRemoved: number;
  spamRemoved: number;
  irrelevantRemoved: number;
  durationMs: number;
}

export interface SearchResponse {
  topic: string;
  normalizedTopic: string;
  extendedWindow: boolean;
  expansion: TopicExpansion;
  results: SearchResult[];
  providers: ProviderStatus[];
  trending: TrendingSummary;
  stats: SearchStats;
  aiProcessing: "ai" | "heuristic";
  aiNote: string | null;
  cached: boolean;
  generatedAt: string;
}

export type SearchStage =
  | "understanding"
  | "expanding"
  | "searching"
  | "deduplicating"
  | "ranking"
  | "summarizing"
  | "done";

/** Newline-delimited JSON events streamed by POST /api/search. */
export type SearchStreamEvent =
  | { type: "status"; stage: SearchStage; message: string }
  | { type: "expansion"; expansion: TopicExpansion }
  | { type: "provider"; status: ProviderStatus; results: NormalizedResult[] }
  | { type: "final"; response: SearchResponse }
  | { type: "error"; message: string; retryAfterSeconds?: number };
