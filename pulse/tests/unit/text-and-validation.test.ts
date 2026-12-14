import { describe, expect, it } from "vitest";
import { cleanText, extractHashtags, jaccard, normalizeTopic, tokenize, uniqueStrings } from "@/lib/utils/text";
import { searchRequestSchema } from "@/lib/validation/schemas";

describe("topic normalization", () => {
  it("lower-cases, collapses whitespace and strips odd punctuation", () => {
    expect(normalizeTopic("  AI   Agents!! ")).toBe("ai agents");
    expect(normalizeTopic("IPL_2026")).toBe("ipl 2026");
    expect(normalizeTopic("#Bollywood")).toBe("#bollywood");
    expect(normalizeTopic("Ｃｒｉｃｋｅｔ")).toBe("cricket"); // full-width (NFKC)
  });

  it("gives identical cache keys for equivalent topics", () => {
    expect(normalizeTopic("AI agents")).toBe(normalizeTopic("ai   AGENTS"));
  });
});

describe("text helpers", () => {
  it("strips HTML and decodes common entities", () => {
    expect(cleanText("<b>Hello</b>&nbsp;&amp; world")).toBe("Hello & world");
  });
  it("truncates on a word boundary with an ellipsis", () => {
    const out = cleanText("one two three four five six seven", 15);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(16);
  });
  it("tokenizes without stopwords", () => {
    expect(tokenize("The latest news about #IPL and cricket")).toEqual(["ipl", "cricket"]);
  });
  it("computes jaccard similarity", () => {
    expect(jaccard(new Set(["a", "b"]), new Set(["a", "b"]))).toBe(1);
    expect(jaccard(new Set(["a"]), new Set(["b"]))).toBe(0);
  });
  it("extracts hashtags but not URL fragments", () => {
    expect(extractHashtags("Loving #IPL2026 and #CSK! see site.com/#anchor")).toEqual(["#IPL2026", "#CSK"]);
  });
  it("dedupes strings case-insensitively", () => {
    expect(uniqueStrings(["AI", "ai", "ML"], 5)).toEqual(["AI", "ML"]);
  });
});

describe("search request validation", () => {
  it("accepts a valid topic and defaults extendedWindow", () => {
    expect(searchRequestSchema.parse({ topic: " IPL " })).toEqual({ topic: "IPL", extendedWindow: false });
  });
  it.each([
    [{ topic: "" }, "Enter a topic"],
    [{ topic: "   " }, "Enter a topic"],
    [{ topic: "x".repeat(101) }, "limited to 100"],
    [{ topic: "bad\u0000topic" }, "invalid characters"],
    [{}, "required"],
  ])("rejects %j", (input, message) => {
    const r = searchRequestSchema.safeParse(input);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(new RegExp(message, "i"));
  });
  it("rejects unknown fields", () => {
    expect(searchRequestSchema.safeParse({ topic: "IPL", admin: true }).success).toBe(false);
  });
});
