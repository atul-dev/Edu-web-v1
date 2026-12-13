import { describe, expect, it } from "vitest";
import { normalizeResult } from "@/lib/search/normalizer";
import { NOW } from "../support/fixtures";

describe("normalizeResult", () => {
  it("maps provider data into the common schema", () => {
    const r = normalizeResult(
      {
        source: "web",
        url: "https://www.example.com/news/ai-agents?utm_source=feed",
        title: "<b>AI agents</b> are everywhere",
        snippet: "A long snippet about #AIAgents and tools.",
        publishedAt: "Sat, 12 Dec 2026 17:00:00 GMT",
        imageUrl: "https://img.example.com/a.jpg",
        discoveryMethod: "web_index",
        providerScore: 1.7,
      },
      NOW,
    );
    expect(r).toMatchObject({
      source: "web",
      title: "AI agents are everywhere",
      domain: "example.com",
      publishedAt: "2026-12-12T17:00:00.000Z",
      imageUrl: "https://img.example.com/a.jpg",
      hashtags: ["#AIAgents"],
      providerScore: 1,
      engagement: { likes: null, comments: null, shares: null, views: null },
    });
    expect(r?.id).toMatch(/^web_/);
  });

  it("keeps missing fields null instead of inventing them", () => {
    const r = normalizeResult({ source: "instagram", url: "https://www.instagram.com/p/Abc12345/", snippet: "caption", discoveryMethod: "web_index" }, NOW);
    expect(r).toMatchObject({ title: null, author: null, publishedAt: null, imageUrl: null, providerScore: null });
  });

  it("rejects unsafe URLs, empty content and negative counts", () => {
    expect(normalizeResult({ source: "web", url: "javascript:alert(1)", title: "x", discoveryMethod: "web_index" }, NOW)).toBeNull();
    expect(normalizeResult({ source: "web", url: "https://a.com/x", discoveryMethod: "web_index" }, NOW)).toBeNull();
    const r = normalizeResult(
      { source: "x", url: "https://x.com/a/status/1234567890", snippet: "hi", engagement: { likes: -5, comments: 3.6, shares: Number.NaN }, discoveryMethod: "x_search_api" },
      NOW,
    );
    expect(r?.engagement).toEqual({ likes: null, comments: 4, shares: null, views: null });
  });

  it("drops non-https image URLs", () => {
    const r = normalizeResult({ source: "web", url: "https://a.com/x", title: "t", imageUrl: "http://a.com/i.png", discoveryMethod: "web_index" }, NOW);
    expect(r?.imageUrl).toBeNull();
  });
});
