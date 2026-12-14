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

export interface TikTokUrlInfo {
  kind: "video" | "tag";
  key: string;
  username: string | null;
  canonical: string;
}

/**
 * Accepts public TikTok video URLs (/@user/video/<id>) and hashtag pages
 * (/tag/<name>). Everything else (login, profiles, discover pages) is null.
 */
export function parseTikTokUrl(raw: string): TikTokUrlInfo | null {
  const url = parseSafeUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "tiktok.com" && host !== "www.tiktok.com" && host !== "m.tiktok.com") return null;
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length >= 3 && /^@[A-Za-z0-9._]{1,30}$/.test(segments[0]) && segments[1] === "video" && /^\d{5,25}$/.test(segments[2])) {
    const username = segments[0].slice(1);
    return { kind: "video", key: segments[2], username, canonical: tiktokVideoUrl(username, segments[2]) };
  }
  if (segments.length >= 2 && segments[0] === "tag" && segments[1]) {
    const tag = safeDecode(segments[1]);
    if (!tag || !/^[\p{L}\p{N}_]{1,100}$/u.test(tag)) return null;
    return { kind: "tag", key: tag, username: null, canonical: `https://www.tiktok.com/tag/${encodeURIComponent(tag)}` };
  }
  return null;
}

/** Public TikTok video URL format. */
export function tiktokVideoUrl(username: string, id: string): string {
  return `https://www.tiktok.com/@${username}/video/${id}`;
}

export interface FacebookUrlInfo {
  kind: "reel" | "video" | "post";
  canonical: string;
  page: string | null;
}

const FB_RESERVED = new Set(["login", "login.php", "help", "policies", "privacy", "settings", "marketplace", "gaming", "events", "groups", "hashtag", "people", "pages", "business"]);

/**
 * Accepts public Facebook reel, video and post URLs. Login pages, profiles
 * and generic pages return null.
 */
export function parseFacebookUrl(raw: string): FacebookUrlInfo | null {
  const url = parseSafeUrl(raw);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (!/^(?:www\.|m\.|web\.)?facebook\.com$/.test(host) && host !== "fb.watch") return null;
  if (host === "fb.watch") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id && /^[\w-]{4,30}$/.test(id) ? { kind: "video", canonical: `https://fb.watch/${id}/`, page: null } : null;
  }
  const s = url.pathname.split("/").filter(Boolean);
  if (s[0] === "reel" && /^\d{5,25}$/.test(s[1] ?? "")) {
    return { kind: "reel", canonical: `https://www.facebook.com/reel/${s[1]}`, page: null };
  }
  if (s[0] === "watch") {
    const v = url.searchParams.get("v");
    return v && /^\d{5,25}$/.test(v) ? { kind: "video", canonical: `https://www.facebook.com/watch/?v=${v}`, page: null } : null;
  }
  if (s[0] === "share" && (s[1] === "r" || s[1] === "v" || s[1] === "p") && /^[\w-]{4,40}$/.test(s[2] ?? "")) {
    const kind = s[1] === "r" ? "reel" : s[1] === "v" ? "video" : "post";
    return { kind, canonical: `https://www.facebook.com/share/${s[1]}/${s[2]}/`, page: null };
  }
  if (s.length >= 3 && !FB_RESERVED.has(s[0].toLowerCase()) && /^[\w.-]{2,80}$/.test(s[0])) {
    if ((s[1] === "videos" || s[1] === "reels") && /^[\w.-]{3,120}$/.test(s[s.length - 1])) {
      return { kind: s[1] === "reels" ? "reel" : "video", canonical: `https://www.facebook.com/${s.slice(0, 3).join("/")}`, page: s[0] };
    }
    if (s[1] === "posts" && /^[\w-]{5,80}$/.test(s[2])) {
      return { kind: "post", canonical: `https://www.facebook.com/${s[0]}/posts/${s[2]}`, page: s[0] };
    }
  }
  return null;
}

/** Public YouTube watch URL. */
export function youtubeVideoUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

function safeDecode(s: string): string | null {
  try {
    return decodeURIComponent(s);
  } catch {
    return null;
  }
}
