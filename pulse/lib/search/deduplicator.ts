import type { NormalizedResult } from "@/lib/types/search";
import { canonicalizeUrl, xStatusId } from "@/lib/utils/url";
import { jaccard, tokenize } from "@/lib/utils/text";

export interface DedupedResult extends NormalizedResult {
  alsoCoveredBy: string[];
}

export interface DedupOutcome {
  results: DedupedResult[];
  removed: number;
}

/** Threshold for "nearly identical headline" (token Jaccard similarity). */
export const TITLE_SIMILARITY_THRESHOLD = 0.72;
const MIN_TITLE_TOKENS = 5;

/** Identity key: X status id, otherwise the canonical URL. */
export function identityKey(r: NormalizedResult): string {
  const id = r.source === "x" ? xStatusId(r.url) : null;
  return id ? `x:${id}` : canonicalizeUrl(r.url);
}

function timeOf(r: NormalizedResult): number {
  return r.publishedAt ? Date.parse(r.publishedAt) : Number.POSITIVE_INFINITY;
}

/** Prefers the original (earliest-dated) source, then richer content. */
function preferred(a: DedupedResult, b: DedupedResult): [keep: DedupedResult, drop: DedupedResult] {
  const ta = timeOf(a);
  const tb = timeOf(b);
  if (ta !== tb) return ta < tb ? [a, b] : [b, a];
  const sa = (a.snippet?.length ?? 0) + (a.imageUrl ? 50 : 0);
  const sb = (b.snippet?.length ?? 0) + (b.imageUrl ? 50 : 0);
  return sa >= sb ? [a, b] : [b, a];
}

function merge(keep: DedupedResult, drop: DedupedResult): DedupedResult {
  const covered = new Set([...keep.alsoCoveredBy, ...drop.alsoCoveredBy]);
  if (drop.domain && drop.domain !== keep.domain) covered.add(drop.domain);
  return {
    ...keep,
    imageUrl: keep.imageUrl ?? drop.imageUrl,
    hashtags: [...new Set([...keep.hashtags, ...drop.hashtags])].slice(0, 8),
    alsoCoveredBy: [...covered].slice(0, 6),
  };
}

/**
 * Removes duplicates while keeping distinct posts about the same subject:
 * 1. exact identity (same URL after removing tracking params / same X post id);
 * 2. near-identical headlines from web articles (same story syndicated or
 *    rewritten by several outlets). Social posts are only merged on identity,
 *    so separate people discussing the same subject are kept.
 */
export function deduplicate(input: NormalizedResult[]): DedupOutcome {
  const byKey = new Map<string, DedupedResult>();
  let removed = 0;

  for (const r of input) {
    const key = identityKey(r);
    const current: DedupedResult = { ...r, alsoCoveredBy: [] };
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, current);
      continue;
    }
    removed++;
    const [keep, drop] = preferred(existing, current);
    byKey.set(key, merge(keep, drop));
  }

  const kept: { result: DedupedResult; tokens: Set<string> }[] = [];
  for (const r of byKey.values()) {
    const titleTokens = r.source === "web" && r.title ? new Set(tokenize(r.title)) : null;
    if (titleTokens && titleTokens.size >= MIN_TITLE_TOKENS) {
      const match = kept.find(
        (k) => k.result.source === "web" && k.tokens.size >= MIN_TITLE_TOKENS && jaccard(k.tokens, titleTokens) >= TITLE_SIMILARITY_THRESHOLD,
      );
      if (match) {
        removed++;
        const [keep, drop] = preferred(match.result, r);
        match.result = merge(keep, drop);
        match.tokens = new Set(tokenize(match.result.title ?? ""));
        continue;
      }
    }
    kept.push({ result: r, tokens: titleTokens ?? new Set() });
  }

  return { results: kept.map((k) => k.result), removed };
}
