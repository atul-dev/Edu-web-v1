import "server-only";

/**
 * Basic in-memory rate limiting. Per-instance only: on serverless platforms
 * each instance keeps its own counters, so pair it with platform-level
 * protection (e.g. Vercel Firewall rate limits) for hard guarantees.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class FixedWindowLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  check(key: string): RateLimitResult {
    const t = this.now();
    if (this.hits.size > 5_000) {
      for (const [k, v] of this.hits) if (v.resetAt <= t) this.hits.delete(k);
    }
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + this.windowMs };
      this.hits.set(key, entry);
    }
    if (entry.count >= this.limit) {
      return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((entry.resetAt - t) / 1000) };
    }
    entry.count++;
    return { allowed: true, remaining: this.limit - entry.count, retryAfterSeconds: 0 };
  }

  reset(): void {
    this.hits.clear();
  }
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 64);
}
