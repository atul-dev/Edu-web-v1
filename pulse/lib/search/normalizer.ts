import type { DiscoveryMethod, Engagement, NormalizedResult, SourceId } from "@/lib/types/search";
import { normalizedResultSchema } from "@/lib/validation/schemas";
import { cleanText, extractHashtags, stableHash } from "@/lib/utils/text";
import { canonicalizeUrl, domainOf, parseSafeUrl, safeHttpsUrl } from "@/lib/utils/url";
import { toIsoDate } from "@/lib/utils/time";

export interface RawResultInput {
  source: SourceId;
  url: string;
  title?: unknown;
  snippet?: unknown;
  author?: unknown;
  authorHandle?: unknown;
  publishedAt?: unknown;
  engagement?: Partial<Record<keyof Engagement, unknown>>;
  imageUrl?: unknown;
  hashtags?: unknown;
  discoveryMethod: DiscoveryMethod;
  providerScore?: unknown;
}

function count(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return null;
  // Counts above ~10B are almost certainly wrong.
  if (raw > 1e10) return null;
  return Math.round(raw);
}

function optionalText(raw: unknown, max: number): string | null {
  const v = cleanText(raw, max);
  return v ? v : null;
}

/**
 * Converts a provider result into the common schema. Missing fields stay
 * null; nothing is invented. Returns null when the result is invalid.
 */
export function normalizeResult(input: RawResultInput, now: Date = new Date()): NormalizedResult | null {
  const url = parseSafeUrl(input.url);
  if (!url) return null;
  const href = url.toString();

  const title = optionalText(input.title, 220);
  const snippet = cleanText(input.snippet, 600);
  if (!title && !snippet) return null;

  const hashtagsInput = Array.isArray(input.hashtags)
    ? input.hashtags.filter((h): h is string => typeof h === "string")
    : [];
  const hashtags = [
    ...new Set(
      [...hashtagsInput.map((h) => (h.startsWith("#") ? h : `#${h}`)), ...extractHashtags(`${title ?? ""} ${snippet}`)]
        .map((h) => h.replace(/[^\p{L}\p{N}_#]/gu, ""))
        .filter((h) => h.length > 2 && h.length <= 51),
    ),
  ].slice(0, 8);

  const providerScore =
    typeof input.providerScore === "number" && Number.isFinite(input.providerScore)
      ? Math.min(1, Math.max(0, input.providerScore))
      : null;

  const candidate: NormalizedResult = {
    id: `${input.source}_${stableHash(canonicalizeUrl(href))}`,
    source: input.source,
    title,
    snippet,
    url: href,
    author: optionalText(input.author, 80),
    authorHandle: optionalText(input.authorHandle, 40),
    publishedAt: toIsoDate(input.publishedAt, now),
    engagement: {
      likes: count(input.engagement?.likes),
      comments: count(input.engagement?.comments),
      shares: count(input.engagement?.shares),
      views: count(input.engagement?.views),
    },
    domain: domainOf(href),
    imageUrl: safeHttpsUrl(input.imageUrl),
    hashtags,
    discoveryMethod: input.discoveryMethod,
    providerScore,
  };

  const parsed = normalizedResultSchema.safeParse(candidate);
  return parsed.success ? (parsed.data as NormalizedResult) : null;
}

export function normalizeMany(inputs: RawResultInput[], now: Date = new Date()): NormalizedResult[] {
  const out: NormalizedResult[] = [];
  for (const input of inputs) {
    const r = normalizeResult(input, now);
    if (r) out.push(r);
  }
  return out;
}
