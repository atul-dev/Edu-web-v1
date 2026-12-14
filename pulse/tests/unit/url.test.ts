import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  domainOf,
  isSafeHttpUrl,
  parseInstagramUrl,
  safeHttpsUrl,
  xHandleFromUrl,
  xSnowflakeDate,
  xStatusId,
} from "@/lib/utils/url";
import { snowflakeAt } from "../support/fixtures";

describe("URL validation", () => {
  it.each([
    ["https://example.com/a", true],
    ["http://news.example.org/x?y=1", true],
    ["javascript:alert(1)", false],
    ["data:text/html,hi", false],
    ["ftp://example.com", false],
    ["https://user:pass@example.com", false],
    ["https://localhost/x", false],
    ["https://127.0.0.1/x", false],
    ["not a url", false],
    [42, false],
  ])("%s -> %s", (input, ok) => {
    expect(isSafeHttpUrl(input)).toBe(ok);
  });

  it("only allows https for images", () => {
    expect(safeHttpsUrl("http://img.example.com/a.png")).toBeNull();
    expect(safeHttpsUrl("https://img.example.com/a.png")).toBe("https://img.example.com/a.png");
  });

  it("extracts domains without www/m prefixes", () => {
    expect(domainOf("https://www.bbc.co.uk/news/1")).toBe("bbc.co.uk");
    expect(domainOf("https://m.example.com")).toBe("example.com");
  });
});

describe("canonicalizeUrl", () => {
  it("removes tracking params, fragments, www and trailing slashes", () => {
    expect(canonicalizeUrl("https://www.Example.com/story/?utm_source=x&id=5&fbclid=abc#top")).toBe(
      "example.com/story?id=5",
    );
  });
  it("sorts remaining params so order does not matter", () => {
    expect(canonicalizeUrl("https://a.com/p?b=2&a=1")).toBe(canonicalizeUrl("https://a.com/p?a=1&b=2"));
  });
  it("collapses x.com and twitter.com URLs of the same post", () => {
    expect(canonicalizeUrl("https://twitter.com/foo/status/1234567890123?s=20")).toBe(
      canonicalizeUrl("https://x.com/foo/status/1234567890123"),
    );
  });
});

describe("X helpers", () => {
  it("parses status ids and handles", () => {
    expect(xStatusId("https://x.com/OpenAI/status/1866000000000000000")).toBe("1866000000000000000");
    expect(xStatusId("https://x.com/i/web/status/1866000000000000000")).toBe("1866000000000000000");
    expect(xStatusId("https://x.com/OpenAI")).toBeNull();
    expect(xStatusId("https://evil.com/x.com/a/status/123456")).toBeNull();
    expect(xHandleFromUrl("https://twitter.com/jack/status/20")).toBeNull(); // id too short
    expect(xHandleFromUrl("https://twitter.com/jack/status/1234567890")).toBe("jack");
  });
  it("derives the creation time from the Snowflake id", () => {
    const iso = "2026-12-12T08:30:00.000Z";
    expect(xSnowflakeDate(snowflakeAt(iso))?.toISOString()).toBe(iso);
    expect(xSnowflakeDate("12345")).toBeNull();
  });
});

describe("parseInstagramUrl", () => {
  it("accepts posts, reels and hashtag pages", () => {
    expect(parseInstagramUrl("https://www.instagram.com/p/CxYz12345/")?.kind).toBe("post");
    expect(parseInstagramUrl("https://instagram.com/reel/AbCdE123_x/?igsh=1")).toMatchObject({
      kind: "reel",
      canonical: "https://www.instagram.com/reel/AbCdE123_x/",
    });
    expect(parseInstagramUrl("https://www.instagram.com/someuser/p/CxYz12345/")).toMatchObject({
      kind: "post",
      username: "someuser",
    });
    expect(parseInstagramUrl("https://www.instagram.com/explore/tags/ipl2026/")).toMatchObject({ kind: "tag", key: "ipl2026" });
  });
  it.each([
    "https://www.instagram.com/accounts/login/?next=/p/abc",
    "https://www.instagram.com/someuser/",
    "https://www.instagram.com/explore/",
    "https://www.instagram.com/",
    "https://notinstagram.com/p/CxYz12345/",
  ])("rejects %s", (url) => {
    expect(parseInstagramUrl(url)).toBeNull();
  });
});

describe("platform URL parsers", () => {
  it("parses TikTok video and tag URLs only", async () => {
    const { parseTikTokUrl } = await import("@/lib/utils/url");
    expect(parseTikTokUrl("https://www.tiktok.com/@some.user/video/7400000000000000001?is_from_webapp=1")).toEqual({
      kind: "video",
      key: "7400000000000000001",
      username: "some.user",
      canonical: "https://www.tiktok.com/@some.user/video/7400000000000000001",
    });
    expect(parseTikTokUrl("https://www.tiktok.com/tag/dance")?.kind).toBe("tag");
    expect(parseTikTokUrl("https://www.tiktok.com/login")).toBeNull();
    expect(parseTikTokUrl("https://www.tiktok.com/@some.user")).toBeNull();
    expect(parseTikTokUrl("https://evil.com/@a/video/7400000000000000001")).toBeNull();
  });

  it("parses Facebook reel, watch, video and post URLs only", async () => {
    const { parseFacebookUrl } = await import("@/lib/utils/url");
    expect(parseFacebookUrl("https://m.facebook.com/reel/123456789012?x=1")?.canonical).toBe("https://www.facebook.com/reel/123456789012");
    expect(parseFacebookUrl("https://www.facebook.com/watch/?v=987654321")?.kind).toBe("video");
    expect(parseFacebookUrl("https://www.facebook.com/SomePage/videos/123456789/")?.page).toBe("SomePage");
    expect(parseFacebookUrl("https://www.facebook.com/SomePage/posts/pfbid02abcdef")?.kind).toBe("post");
    expect(parseFacebookUrl("https://www.facebook.com/share/r/1AbCdEf/")?.kind).toBe("reel");
    expect(parseFacebookUrl("https://www.facebook.com/login.php")).toBeNull();
    expect(parseFacebookUrl("https://www.facebook.com/groups/abc/posts/12345")).toBeNull();
    expect(parseFacebookUrl("https://www.facebook.com/SomePage")).toBeNull();
    expect(parseFacebookUrl("https://facebook.com.evil.com/reel/123456789012")).toBeNull();
  });
});
