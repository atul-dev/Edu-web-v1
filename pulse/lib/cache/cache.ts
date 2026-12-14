import "server-only";
import { config } from "@/lib/config";

/**
 * Small cache abstraction. In-memory (per server instance) by default; uses
 * an Upstash/Vercel KV compatible Redis REST API when configured. Cache
 * failures are never fatal: a broken cache just means a cache miss.
 */
export interface Cache {
  readonly kind: "memory" | "redis";
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

interface Entry {
  value: string;
  expiresAt: number;
}

export class MemoryCache implements Cache {
  readonly kind = "memory" as const;
  private readonly store = new Map<string, Entry>();

  constructor(
    private readonly maxEntries = 200,
    private readonly now: () => number = Date.now,
  ) {}

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.now()) {
      this.store.delete(key);
      return null;
    }
    // Refresh LRU position.
    this.store.delete(key);
    this.store.set(key, entry);
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    this.store.delete(key);
    this.store.set(key, { value: JSON.stringify(value), expiresAt: this.now() + ttlSeconds * 1000 });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  get size(): number {
    return this.store.size;
  }
}

/** Redis over the Upstash REST protocol (also used by Vercel KV). */
export class RedisRestCache implements Cache {
  readonly kind = "redis" as const;

  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  private async command(args: (string | number)[]): Promise<unknown> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(2_000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`cache HTTP ${res.status}`);
    const json = (await res.json()) as { result?: unknown; error?: string };
    if (json.error) throw new Error("cache error");
    return json.result;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const result = await this.command(["GET", key]);
      return typeof result === "string" ? (JSON.parse(result) as T) : null;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    try {
      await this.command(["SET", key, JSON.stringify(value), "EX", ttlSeconds]);
    } catch {
      /* cache write failures are non-fatal */
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.command(["DEL", key]);
    } catch {
      /* ignore */
    }
  }
}

const globalForCache = globalThis as unknown as { __pulseCache?: Cache };

export function getCache(): Cache {
  if (!globalForCache.__pulseCache) {
    const { url, token } = config.redis;
    globalForCache.__pulseCache = url && token ? new RedisRestCache(url, token) : new MemoryCache();
  }
  return globalForCache.__pulseCache;
}

/** Test hook. */
export function setCacheForTesting(cache: Cache | undefined): void {
  globalForCache.__pulseCache = cache;
}
