import type { SearchWindow } from "@/lib/types/search";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export const WINDOW_HOURS: Record<SearchWindow, number> = { "24h": 24, "72h": 72, "7d": 168 };

export const WINDOW_LABELS: Record<SearchWindow, string> = {
  "24h": "last 24 hours",
  "72h": "last 72 hours",
  "7d": "last 7 days",
};

/**
 * Relative label for a publication timestamp. Returns "Date unavailable" when
 * the timestamp is missing or unparseable: timestamps are never guessed.
 */
export function formatRelativeTime(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "Date unavailable";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "Date unavailable";
  const diff = now.getTime() - t;
  // Allow a little clock skew; anything further in the future is suspicious.
  if (diff < -5 * MINUTE) return "Date unavailable";
  if (diff < MINUTE) return "Just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  if (diff < WEEK) return `${Math.floor(diff / DAY)}d ago`;
  if (diff < 5 * WEEK) return `${Math.floor(diff / WEEK)}w ago`;
  return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Normalises a provider date string to ISO-8601, or null if unreliable. */
export function toIsoDate(raw: unknown, now: Date = new Date()): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const t = Date.parse(raw);
  if (Number.isNaN(t)) return null;
  // Reject future dates (beyond small skew) and absurdly old ones.
  if (t > now.getTime() + 10 * MINUTE) return null;
  if (t < Date.UTC(2006, 0, 1)) return null;
  return new Date(t).toISOString();
}

/** YYYY-MM-DD in UTC, `daysAgo` days before `now`. */
export function utcDateString(now: Date, daysAgo = 0): string {
  const d = new Date(now.getTime() - daysAgo * DAY);
  return d.toISOString().slice(0, 10);
}

export function ageHours(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, (now.getTime() - t) / HOUR);
}
