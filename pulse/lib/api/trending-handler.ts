import "server-only";
import { config } from "@/lib/config";
import { clientKey, FixedWindowLimiter } from "@/lib/rate-limit";
import { getTrendingFeed, type TrendingDeps } from "@/lib/trending/feeds";
import { isTrendingRegion } from "@/lib/trending/regions";
import { ProviderError } from "@/lib/utils/http";
import { trendingQuerySchema } from "@/lib/validation/schemas";
import { jsonError } from "./search-handler";

const g = globalThis as unknown as { __pulseTrendingLimiter?: FixedWindowLimiter };

export function getTrendingLimiter(): FixedWindowLimiter {
  g.__pulseTrendingLimiter ??= new FixedWindowLimiter(config.limits.trendingRateLimitPerMinute, 60_000);
  return g.__pulseTrendingLimiter;
}

/** GET /api/trending?platform=youtube&region=IN */
export async function handleTrendingRequest(request: Request, deps?: TrendingDeps): Promise<Response> {
  const url = new URL(request.url);
  const parsed = trendingQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  const { platform, region } = parsed.data;
  if (!isTrendingRegion(region)) return jsonError(400, "Unsupported region.");

  const limit = getTrendingLimiter().check(clientKey(request));
  if (!limit.allowed) {
    return jsonError(429, "Too many requests. Please wait a moment and try again.", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  try {
    const feed = await getTrendingFeed(platform, region, { signal: request.signal, deps });
    return Response.json(feed, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ProviderError && err.code === "aborted") return jsonError(499, "Request cancelled.");
    console.error("[pulse] trending request failed:", err instanceof Error ? err.name : "unknown");
    return jsonError(500, "Could not load trends right now.");
  }
}
