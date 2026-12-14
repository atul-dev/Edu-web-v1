import { describe, expect, it } from "vitest";
import { formatRelativeTime, toIsoDate, utcDateString } from "@/lib/utils/time";

const now = new Date("2026-12-13T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe("formatRelativeTime", () => {
  it.each([
    [ago(20_000), "Just now"],
    [ago(5 * 60_000), "5m ago"],
    [ago(2 * 3_600_000), "2h ago"],
    [ago(26 * 3_600_000), "1d ago"],
    [ago(3 * 86_400_000), "3d ago"],
    [ago(8 * 86_400_000), "1w ago"],
  ])("%s -> %s", (iso, label) => {
    expect(formatRelativeTime(iso, now)).toBe(label);
  });

  it("never guesses missing or invalid dates", () => {
    expect(formatRelativeTime(null, now)).toBe("Date unavailable");
    expect(formatRelativeTime("garbage", now)).toBe("Date unavailable");
    expect(formatRelativeTime(new Date(now.getTime() + 3_600_000).toISOString(), now)).toBe("Date unavailable");
  });

  it("falls back to an absolute date for old items", () => {
    expect(formatRelativeTime("2026-01-02T00:00:00Z", now)).toMatch(/Jan 2, 2026/);
  });
});

describe("toIsoDate", () => {
  it("parses RFC 2822 dates from Tavily", () => {
    expect(toIsoDate("Sat, 12 Dec 2026 17:00:00 GMT", now)).toBe("2026-12-12T17:00:00.000Z");
  });
  it("rejects future, ancient and unparseable dates", () => {
    expect(toIsoDate("2027-01-01T00:00:00Z", now)).toBeNull();
    expect(toIsoDate("1999-01-01", now)).toBeNull();
    expect(toIsoDate("yesterday", now)).toBeNull();
    expect(toIsoDate(undefined, now)).toBeNull();
  });
  it("formats UTC date strings for API date filters", () => {
    expect(utcDateString(now, 3)).toBe("2026-12-10");
  });
});
