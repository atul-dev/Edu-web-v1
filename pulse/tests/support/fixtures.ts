import type { NormalizedResult, TopicExpansion } from "@/lib/types/search";

export const NOW = new Date("2026-12-13T12:00:00.000Z");

export function hoursAgo(h: number): string {
  return new Date(NOW.getTime() - h * 3_600_000).toISOString();
}

let counter = 0;
export function makeResult(overrides: Partial<NormalizedResult> = {}): NormalizedResult {
  counter++;
  return {
    id: `web_${counter}`,
    source: "web",
    title: `Headline number ${counter} about artificial intelligence agents`,
    snippet: "Developers are discussing new autonomous coding agents and frameworks released this week.",
    url: `https://example${counter}.com/story-${counter}`,
    author: null,
    authorHandle: null,
    publishedAt: hoursAgo(2),
    engagement: { likes: null, comments: null, shares: null, views: null },
    domain: `example${counter}.com`,
    imageUrl: null,
    hashtags: [],
    discoveryMethod: "web_index",
    providerScore: 0.7,
    ...overrides,
  };
}

export function makeExpansion(topic = "AI agents"): TopicExpansion {
  return {
    original: topic,
    queries: [topic, `${topic} latest releases`, `${topic} frameworks`],
    keywords: ["autonomous", "coding", "frameworks"],
    hashtags: ["#AIAgents"],
    people: [],
    companies: [],
    products: [],
    events: [],
    method: "ai",
  };
}

/** Builds a Snowflake id for a given time (X post ids encode their timestamp). */
export function snowflakeAt(iso: string, seq = 1): string {
  const ms = BigInt(Date.parse(iso)) - BigInt(1288834974657);
  return ((ms << BigInt(22)) + BigInt(seq)).toString();
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
