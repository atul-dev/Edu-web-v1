import "server-only";

/**
 * Server-side configuration. API keys are read lazily from the environment
 * and are never exported in a form that could reach the client bundle.
 */

function intEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function strEnv(name: string): string | null {
  const v = process.env[name]?.trim();
  return v ? v : null;
}

export type LlmProviderName = "anthropic" | "openai";

export const config = {
  keys: {
    get xai() {
      return strEnv("XAI_API_KEY");
    },
    get tavily() {
      return strEnv("TAVILY_API_KEY");
    },
    get anthropic() {
      return strEnv("ANTHROPIC_API_KEY");
    },
    get openai() {
      return strEnv("OPENAI_API_KEY");
    },
    /** YouTube Data API v3 key (Google Cloud). Gives real view/like/comment counts. */
    get youtube() {
      return strEnv("YOUTUBE_API_KEY");
    },
    /** TikTok Research API client credentials (approved researchers only). */
    get tiktokClientKey() {
      return strEnv("TIKTOK_CLIENT_KEY");
    },
    get tiktokClientSecret() {
      return strEnv("TIKTOK_CLIENT_SECRET");
    },
    /** Instagram Graph API (hashtag search) access token for a Business/Creator account. */
    get instagramAccessToken() {
      return strEnv("INSTAGRAM_ACCESS_TOKEN");
    },
    get instagramBusinessAccountId() {
      return strEnv("INSTAGRAM_BUSINESS_ACCOUNT_ID");
    },
  },
  platforms: {
    get metaGraphVersion() {
      const v = strEnv("META_GRAPH_API_VERSION");
      return v && /^v\d{1,3}\.\d$/.test(v) ? v : "v26.0";
    },
    /** Hashtags (without #) the Instagram trending feed watches. The Graph API allows 30 unique hashtags per 7 days. */
    get instagramTrendingHashtags(): string[] {
      const raw = strEnv("INSTAGRAM_TRENDING_HASHTAGS") ?? "trending,viral,reels";
      return [
        ...new Set(
          raw
            .split(",")
            .map((t) => t.trim().replace(/^#/, "").toLowerCase())
            .filter((t) => /^[\p{L}\p{N}_]{2,50}$/u.test(t)),
        ),
      ].slice(0, 5);
    },
    get tiktokConfigured(): boolean {
      return !!(config.keys.tiktokClientKey && config.keys.tiktokClientSecret);
    },
    get instagramGraphConfigured(): boolean {
      return !!(config.keys.instagramAccessToken && config.keys.instagramBusinessAccountId);
    },
  },
  models: {
    get xai() {
      return strEnv("XAI_MODEL") ?? "grok-4.7";
    },
    get anthropic() {
      return strEnv("ANTHROPIC_MODEL") ?? "claude-opus-5-5";
    },
    get openai() {
      return strEnv("OPENAI_MODEL") ?? "gpt-5-mini";
    },
  },
  /** Which LLM to use when both keys are set. Defaults to Anthropic. */
  get llmProvider(): LlmProviderName | null {
    const preferred = strEnv("LLM_PROVIDER")?.toLowerCase();
    const hasAnthropic = !!this.keys.anthropic;
    const hasOpenAI = !!this.keys.openai;
    if (preferred === "openai" && hasOpenAI) return "openai";
    if (preferred === "anthropic" && hasAnthropic) return "anthropic";
    if (hasAnthropic) return "anthropic";
    if (hasOpenAI) return "openai";
    return null;
  },
  limits: {
    get providerTimeoutMs() {
      return intEnv("PROVIDER_TIMEOUT_MS", 25_000, 3_000, 120_000);
    },
    get xTimeoutMs() {
      return intEnv("X_PROVIDER_TIMEOUT_MS", 60_000, 5_000, 180_000);
    },
    get llmTimeoutMs() {
      return intEnv("LLM_TIMEOUT_MS", 45_000, 5_000, 180_000);
    },
    get expansionTimeoutMs() {
      return intEnv("EXPANSION_TIMEOUT_MS", 15_000, 2_000, 60_000);
    },
    get resultsPerSource() {
      return intEnv("MAX_RESULTS_PER_SOURCE", 15, 3, 20);
    },
    get maxResultsForProcessing() {
      return intEnv("MAX_RESULTS_FOR_PROCESSING", 60, 10, 80);
    },
    get xMaxTurns() {
      return intEnv("XAI_MAX_TURNS", 3, 1, 6);
    },
    get cacheTtlSeconds() {
      return intEnv("SEARCH_CACHE_TTL_SECONDS", 900, 0, 86_400);
    },
    get partialCacheTtlSeconds() {
      return intEnv("SEARCH_PARTIAL_CACHE_TTL_SECONDS", 120, 0, 3_600);
    },
    get rateLimitPerMinute() {
      return intEnv("RATE_LIMIT_PER_MINUTE", 8, 1, 1_000);
    },
    get trendingCacheTtlSeconds() {
      return intEnv("TRENDING_CACHE_TTL_SECONDS", 1_800, 60, 86_400);
    },
    get trendingRateLimitPerMinute() {
      return intEnv("TRENDING_RATE_LIMIT_PER_MINUTE", 30, 1, 1_000);
    },
    get maxUncachedSearchesPerHour() {
      return intEnv("MAX_UNCACHED_SEARCHES_PER_HOUR", 120, 1, 100_000);
    },
  },
  redis: {
    get url() {
      return strEnv("UPSTASH_REDIS_REST_URL") ?? strEnv("KV_REST_API_URL");
    },
    get token() {
      return strEnv("UPSTASH_REDIS_REST_TOKEN") ?? strEnv("KV_REST_API_TOKEN");
    },
  },
};
