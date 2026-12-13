import { describe, expect, it } from "vitest";
import { MemoryCache } from "@/lib/cache/cache";
import { FixedWindowLimiter } from "@/lib/rate-limit";
import { heuristicExpansion, sanitizeExpansion } from "@/lib/search/topic-expander";

describe("MemoryCache", () => {
  it("returns values until they expire", async () => {
    let t = 1_000;
    const cache = new MemoryCache(10, () => t);
    await cache.set("k", { a: 1 }, 900);
    expect(await cache.get("k")).toEqual({ a: 1 });
    t += 899_000;
    expect(await cache.get("k")).toEqual({ a: 1 });
    t += 2_000;
    expect(await cache.get("k")).toBeNull();
  });

  it("evicts least recently used entries and ignores ttl <= 0", async () => {
    const cache = new MemoryCache(2);
    await cache.set("a", 1, 60);
    await cache.set("b", 2, 60);
    await cache.get("a");
    await cache.set("c", 3, 60);
    expect(await cache.get("b")).toBeNull();
    expect(await cache.get("a")).toBe(1);
    await cache.set("z", 1, 0);
    expect(await cache.get("z")).toBeNull();
  });

  it("returns copies so callers cannot mutate cached data", async () => {
    const cache = new MemoryCache();
    const value = { list: [1] };
    await cache.set("k", value, 60);
    value.list.push(2);
    expect(await cache.get("k")).toEqual({ list: [1] });
  });
});

describe("FixedWindowLimiter", () => {
  it("limits per key and resets after the window", () => {
    let t = 0;
    const limiter = new FixedWindowLimiter(2, 60_000, () => t);
    expect(limiter.check("ip").allowed).toBe(true);
    expect(limiter.check("ip").allowed).toBe(true);
    const blocked = limiter.check("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
    expect(limiter.check("other").allowed).toBe(true);
    t = 60_001;
    expect(limiter.check("ip").allowed).toBe(true);
  });
});

describe("topic expansion validation", () => {
  it("heuristic expansion preserves the topic", () => {
    const e = heuristicExpansion("Cricket");
    expect(e.queries[0]).toBe("Cricket");
    expect(e.hashtags).toEqual(["#Cricket"]);
    expect(e.method).toBe("heuristic");
  });

  it("forces the original topic first, caps queries at 5 and dedupes", () => {
    const e = sanitizeExpansion("IPL", {
      queries: ["ipl", "IPL team updates", "IPL auction", "IPL auction", "IPL player form", "IPL schedule", "IPL fans", "extra"],
      keywords: ["cricket"],
      hashtags: ["IPL2026", "#bad tag", "#ok_tag", "#"],
      people: [],
      companies: ["BCCI"],
      products: [],
      events: [],
    });
    expect(e.queries[0]).toBe("IPL");
    expect(e.queries).toHaveLength(5);
    expect(new Set(e.queries.map((q) => q.toLowerCase())).size).toBe(5);
    expect(e.hashtags).toEqual(["#IPL2026", "#ok_tag"]);
    expect(e.companies).toEqual(["BCCI"]);
    expect(e.method).toBe("ai");
  });

  it("falls back to heuristic queries when the model returns too few", () => {
    const e = sanitizeExpansion("Gaming", { queries: [], keywords: [], hashtags: [], people: [], companies: [], products: [], events: [] });
    expect(e.queries.length).toBeGreaterThanOrEqual(2);
    expect(e.hashtags).toEqual(["#Gaming"]);
  });
});
