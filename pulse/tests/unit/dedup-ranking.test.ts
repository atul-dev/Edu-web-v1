import { describe, expect, it } from "vitest";
import { deduplicate } from "@/lib/search/deduplicator";
import {
  engagementScore,
  freshnessScore,
  heuristicRelevance,
  qualityScore,
  rankResults,
  UNKNOWN_DATE_FRESHNESS,
} from "@/lib/search/ranking";
import { hoursAgo, makeExpansion, makeResult, NOW } from "../support/fixtures";

describe("deduplicate", () => {
  it("removes identical URLs that differ only by tracking parameters", () => {
    const a = makeResult({ url: "https://news.com/story?utm_source=x", title: "Story A unique words here" });
    const b = makeResult({ url: "https://www.news.com/story/", title: "Story A unique words here again" });
    const { results, removed } = deduplicate([a, b]);
    expect(results).toHaveLength(1);
    expect(removed).toBe(1);
  });

  it("removes the same X post reached via twitter.com and x.com", () => {
    const a = makeResult({ source: "x", url: "https://twitter.com/u/status/1866000000000000000", title: null });
    const b = makeResult({ source: "x", url: "https://x.com/u/status/1866000000000000000?s=20", title: null });
    expect(deduplicate([a, b]).results).toHaveLength(1);
  });

  it("merges nearly identical headlines and keeps the earliest (original) source", () => {
    const original = makeResult({
      url: "https://original.com/a",
      domain: "original.com",
      title: "OpenAI launches new autonomous coding agent for developers",
      publishedAt: hoursAgo(10),
    });
    const copy = makeResult({
      url: "https://copycat.com/b",
      domain: "copycat.com",
      title: "OpenAI launches new autonomous coding agent for developers today",
      publishedAt: hoursAgo(3),
    });
    const { results, removed } = deduplicate([copy, original]);
    expect(removed).toBe(1);
    expect(results[0].url).toBe("https://original.com/a");
    expect(results[0].alsoCoveredBy).toEqual(["copycat.com"]);
  });

  it("keeps separate posts that discuss the same subject", () => {
    const a = makeResult({ source: "x", url: "https://x.com/a/status/1866000000000000001", title: null, snippet: "IPL auction was wild today" });
    const b = makeResult({ source: "x", url: "https://x.com/b/status/1866000000000000002", title: null, snippet: "IPL auction was wild today" });
    expect(deduplicate([a, b]).results).toHaveLength(2);
  });

  it("keeps different stories with partially overlapping headlines", () => {
    const a = makeResult({ title: "India beat Australia in the first test match at Perth" });
    const b = makeResult({ title: "Australia announce squad changes ahead of second test match" });
    expect(deduplicate([a, b]).results).toHaveLength(2);
  });
});

describe("scores", () => {
  it("freshness halves every 24 hours and is neutral for unknown dates", () => {
    expect(freshnessScore(hoursAgo(0), NOW)).toBeCloseTo(1);
    expect(freshnessScore(hoursAgo(24), NOW)).toBeCloseTo(0.5);
    expect(freshnessScore(null, NOW)).toBe(UNKNOWN_DATE_FRESHNESS);
  });

  it("engagement is null when nothing is reported and log-scaled otherwise", () => {
    expect(engagementScore({ likes: null, comments: null, shares: null, views: null })).toBeNull();
    const small = engagementScore({ likes: 10, comments: 1, shares: 0, views: null })!;
    const big = engagementScore({ likes: 50_000, comments: 4_000, shares: 9_000, views: null })!;
    expect(big).toBeGreaterThan(small);
    expect(big).toBeLessThanOrEqual(1);
  });

  it("penalises spammy low-quality text and rewards credible outlets", () => {
    expect(qualityScore(makeResult({ domain: "reuters.com" }))).toBeGreaterThan(qualityScore(makeResult({ domain: "random-blog.net" })));
    expect(qualityScore(makeResult({ snippet: "Click here for free followers giveaway!!" }))).toBeLessThan(0.5);
  });

  it("heuristic relevance prefers on-topic text", () => {
    const exp = makeExpansion("AI agents");
    const onTopic = makeResult({ title: "AI agents get autonomous coding frameworks", snippet: "agents" });
    const offTopic = makeResult({ title: "Best pasta recipes", snippet: "Cooking tips for dinner", providerScore: 0.9 });
    expect(heuristicRelevance(onTopic, exp)).toBeGreaterThan(heuristicRelevance(offTopic, exp));
  });
});

describe("rankResults", () => {
  it("does not let a fresh but irrelevant post outrank a relevant one", () => {
    const relevant = { ...makeResult({ publishedAt: hoursAgo(30) }), alsoCoveredBy: [] };
    const irrelevantFresh = {
      ...makeResult({ source: "x", publishedAt: hoursAgo(0.1), engagement: { likes: 90_000, comments: 5_000, shares: 20_000, views: null } }),
      alsoCoveredBy: [],
    };
    const ranked = rankResults(
      [
        { result: irrelevantFresh, relevance: 0.2, summary: null },
        { result: relevant, relevance: 0.95, summary: "Relevant" },
      ],
      NOW,
    );
    expect(ranked[0].id).toBe(relevant.id);
  });

  it("uses recency and engagement to order equally relevant results", () => {
    const older = { ...makeResult({ publishedAt: hoursAgo(60) }), alsoCoveredBy: [] };
    const newer = { ...makeResult({ publishedAt: hoursAgo(1) }), alsoCoveredBy: [] };
    const ranked = rankResults(
      [
        { result: older, relevance: 0.8, summary: null },
        { result: newer, relevance: 0.8, summary: null },
      ],
      NOW,
    );
    expect(ranked.map((r) => r.id)).toEqual([newer.id, older.id]);
    expect(ranked[0]).toMatchObject({ relevanceScore: 0.8, engagementScore: null });
  });
});
