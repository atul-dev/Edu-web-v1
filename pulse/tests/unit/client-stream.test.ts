import { describe, expect, it } from "vitest";
import { readNdjson, searchReducer, type SearchState } from "@/hooks/useSearchStream";
import type { ProviderStatus, SearchStreamEvent } from "@/lib/types/search";
import { formatCount } from "@/lib/format";
import { searchHref } from "@/lib/search-href";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      chunks.forEach((ch) => c.enqueue(enc.encode(ch)));
      c.close();
    },
  });
}

describe("readNdjson", () => {
  it("parses events split across chunk boundaries", async () => {
    const events: SearchStreamEvent[] = [];
    for await (const e of readNdjson(streamOf(['{"type":"status","stage":"exp', 'anding","message":"m"}\n{"type":"err', 'or","message":"x"}']))) {
      events.push(e);
    }
    expect(events.map((e) => e.type)).toEqual(["status", "error"]);
  });
});

describe("searchReducer", () => {
  const base: SearchState = {
    phase: "loading",
    statusMessage: "",
    expansion: null,
    providers: {},
    preview: [],
    response: null,
    error: null,
  };

  it("adds provider results progressively and replaces them per source", () => {
    const status: ProviderStatus = { source: "web", label: "Web", state: "success", message: null, resultCount: 1, window: "24h", notes: [], durationMs: 5 };
    const r = { id: "w1", source: "web" } as never;
    let s = searchReducer(base, { type: "event", event: { type: "provider", status, results: [r] } });
    s = searchReducer(s, { type: "event", event: { type: "provider", status, results: [r] } });
    expect(s.preview).toHaveLength(1);
    expect(s.providers.web?.state).toBe("success");
  });

  it("moves to error on an error event", () => {
    const s = searchReducer(base, { type: "event", event: { type: "error", message: "nope" } });
    expect(s).toMatchObject({ phase: "error", error: "nope" });
  });
});

describe("misc formatting", () => {
  it("formats engagement counts compactly", () => {
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1_234)).toBe("1.2K");
    expect(formatCount(2_500_000)).toBe("2.5M");
    expect(formatCount(123_456)).toBe("123K");
  });
  it("builds search URLs", () => {
    expect(searchHref(" AI agents ")).toBe("/search?q=AI+agents");
    expect(searchHref("IPL", true)).toBe("/search?q=IPL&window=7d");
  });
});
