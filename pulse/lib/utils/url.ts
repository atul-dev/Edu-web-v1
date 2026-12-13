/** URL helpers: validation, canonicalisation and platform-specific parsing. */

const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "igsh",
  "ref",
  "ref_src",
  "ref_url",
  "s",
  "t",
  "si",
  "src",
  "cmpid",
  "ocid",
  "smid",
  "taid",
  "spm",
  "_ga",
  "guccounter",
]);

/** Returns a parsed URL if it is an absolute http(s) URL without credentials. */
export function parseSafeUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":")) {
    return null;
  }
  return url;
}

export function isSafeHttpUrl(raw: unknown): raw is string {
  return parseSafeUrl(raw) !== null;
}

/** Returns the URL string only when it is a safe https URL (used for images). */
export function safeHttpsUrl(raw: unknown): string | null {
  const url = parseSafeUrl(raw);
  return url && url.protocol === "https:" ? url.toString() : null;
}

export function domainOf(raw: string): string | null {
  const url = parseSafeUrl(raw);
  if (!url) return null;
  return url.hostname.toLowerCase().replace(/^(www|m|mobile|amp)\./, "");
}

/**
 * Canonical form used for duplicate detection: lower-case host without www,
 * no fragment, no tracking parameters, sorted query, no trailing slash, and
 * X/Twitter posts collapsed to their status id.
 */
export function canonicalizeUrl(raw: string): string {
  const url = parseSafeUrl(raw);
  if (!url) return raw.trim();

  const xId = xStatusId(raw);
  if (xId) return `x:status:${xId}`;

  const host = url.hostname.toLowerCase().replace(/^(www|m|mobile|amp)\./, "");
  const params = [...url.searchParams.entries()]
    .filter(([key]) => {
      const k = key.toLowerCase();
      return !k.startsWith("utm_") && !TRACKING_PARAMS.has(k);
    })
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length
    ? "?" + params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&")
    : "";
  let path = url.pathname.replace(/\/amp\/?$/, "/").replace(/\/+$/, "");
  if (path === "") path = "/";
  return `${host}${path}${query}`;
}

const X_STATUS_RE =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})(?:[/?#].*)?$/i;
const X_WEB_STATUS_RE =
  /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/i\/(?:web\/)?status\/(\d{5,25})(?:[/?#].*)?$/i;

/** Extracts the numeric post id from an X/Twitter status URL. */
export function xStatusId(raw: string): string | null {
  const m = X_STATUS_RE.exec(raw.trim());
  if (m) return m[2];
  const w = X_WEB_STATUS_RE.exec(raw.trim());
  return w ? w[1] : null;
}

export function xHandleFromUrl(raw: string): string | null {
  const m = X_STATUS_RE.exec(raw.trim());
  if (!m || m[1].toLowerCase() === "i") return null;
  return m[1];
}

/** X ids are Snowflake ids: the creation time is encoded in the id itself. */
const TWITTER_EPOCH_MS = BigInt(1288834974657);
export function xSnowflakeDate(id: string): Date | null {
  try {
    const ms = Number((BigInt(id) >> BigInt(22)) + TWITTER_EPOCH_MS);
    // Snowflake ids only exist since Nov 4, 2010; smaller ids are legacy sequential ids.
    if (!Number.isFinite(ms) || ms < Date.UTC(2010, 10, 5)) return null;
    return new Date(ms);
  } catch {
    return null;
  }
}

export type InstagramKind = "post" | "reel" | "tag";

export interface InstagramUrlInfo {
  kind: InstagramKind;
  /** Shortcode for posts/reels, tag name for hashtag pages. */
  key: string;
  username: string | null;
  canonical: string;
}

/**
 * Accepts only public Instagram content URLs (posts, reels, hashtag pages).
 * Login pages, profile roots and generic explore pages return null.
 */
export function parseInstagramUrl(raw: string): InstagramUrlInfo | null {
  const url = parseSafeUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "instagram.com" && host !== "www.instagram.com" && host !== "m.instagram.com") {
    return null;
  }
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  const contentTypes: Record<string, InstagramKind> = { p: "post", reel: "reel", reels: "reel", tv: "reel" };

  // /p/<code>, /reel/<code>
  if (segments.length >= 2 && contentTypes[segments[0]] && /^[\w-]{5,40}$/.test(segments[1])) {
    const kind = contentTypes[segments[0]];
    return {
      kind,
      key: segments[1],
      username: null,
      canonical: `https://www.instagram.com/${kind === "post" ? "p" : "reel"}/${segments[1]}/`,
    };
  }
  // /<username>/p/<code>, /<username>/reel/<code>
  if (
    segments.length >= 3 &&
    /^[A-Za-z0-9._]{1,30}$/.test(segments[0]) &&
    contentTypes[segments[1]] &&
    /^[\w-]{5,40}$/.test(segments[2])
  ) {
    const kind = contentTypes[segments[1]];
    return {
      kind,
      key: segments[2],
      username: segments[0],
      canonical: `https://www.instagram.com/${kind === "post" ? "p" : "reel"}/${segments[2]}/`,
    };
  }
  // /explore/tags/<tag>
  if (segments.length >= 3 && segments[0] === "explore" && segments[1] === "tags" && segments[2]) {
    const tag = decodeURIComponent(segments[2]);
    if (!/^[\p{L}\p{N}_]{1,100}$/u.test(tag)) return null;
    return { kind: "tag", key: tag, username: null, canonical: `https://www.instagram.com/explore/tags/${segments[2]}/` };
  }
  return null;
}
