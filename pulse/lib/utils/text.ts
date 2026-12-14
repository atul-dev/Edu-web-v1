/** Text helpers shared by normalisation, deduplication and ranking. */

/** Collapses whitespace and trims. Used for display and cache keys. */
export function cleanText(raw: unknown, maxLength = 600): string {
  if (typeof raw !== "string") return "";
  const text = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…";
}

/** Normalised topic used for cache keys and comparisons. */
export function normalizeTopic(topic: string): string {
  return topic
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s_]+/g, " ")
    .replace(/[^\p{L}\p{N}#@&+.' -]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set(
  "a an and are as at be by for from has have in is it its of on or that the this to was were will with about after over new latest news says said vs".split(
    " ",
  ),
);

export function tokenize(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}#]+/u)
    .map((t) => t.replace(/^#/, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

export function extractHashtags(text: string, limit = 8): string[] {
  const tags = new Set<string>();
  for (const m of text.matchAll(/(?:^|[^\p{L}\p{N}_&/=?#])#([\p{L}\p{N}_]{2,50})/gu)) {
    tags.add(`#${m[1]}`);
    if (tags.size >= limit) break;
  }
  return [...tags];
}

/** Stable short hash (FNV-1a) for result ids. */
export function stableHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Removes duplicates case-insensitively, keeping the first spelling. */
export function uniqueStrings(values: string[], limit: number, maxLength = 80): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const v = cleanText(raw, maxLength);
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
    if (out.length >= limit) break;
  }
  return out;
}
