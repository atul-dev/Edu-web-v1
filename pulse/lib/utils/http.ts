/** HTTP helpers for calling upstream providers with timeouts and safe errors. */

export type ProviderErrorCode =
  | "unconfigured"
  | "auth"
  | "rate_limit"
  | "timeout"
  | "aborted"
  | "upstream"
  | "invalid_response"
  | "unavailable";

/**
 * An error whose `message` is safe to show to end users. Upstream response
 * bodies and API keys are never included.
 */
export class ProviderError extends Error {
  readonly code: ProviderErrorCode;
  readonly status: number | null;

  constructor(code: ProviderErrorCode, message: string, status: number | null = null) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    this.status = status;
  }
}

/** Combines an optional parent signal with a timeout. */
export function timeoutSignal(timeoutMs: number, parent?: AbortSignal): AbortSignal {
  const signals = [AbortSignal.timeout(timeoutMs)];
  if (parent) signals.push(parent);
  return AbortSignal.any(signals);
}

function isAbortLike(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "AbortError" || err.name === "TimeoutError" || (err as { code?: string }).code === "ABORT_ERR")
  );
}

export interface JsonRequest {
  url: string;
  /** GET when omitted. */
  body?: unknown;
  /** Send `body` as application/x-www-form-urlencoded instead of JSON. */
  form?: boolean;
  /**
   * JSON keys whose integer values exceed Number.MAX_SAFE_INTEGER (e.g.
   * TikTok's 64-bit video ids). They are turned into strings before parsing
   * so no precision is lost.
   */
  bigIntKeys?: string[];
  headers: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
  providerName: string;
}

/** Wraps long integer values of the given keys in quotes. */
export function quoteBigInts(json: string, keys: string[]): string {
  const names = keys.map((k) => k.replace(/[^\w]/g, "")).filter(Boolean).join("|");
  if (!names) return json;
  return json.replace(new RegExp(`("(?:${names})"\\s*:\\s*)(-?\\d{16,})(?=\\s*[,}\\]])`, "g"), '$1"$2"');
}

/** POSTs JSON and returns parsed JSON, mapping failures to ProviderError. */
export function postJson(req: JsonRequest & { body: unknown }): Promise<unknown> {
  return requestJson(req);
}

/** GETs JSON (e.g. query-string APIs such as YouTube or the Graph API). */
export function getJson(req: Omit<JsonRequest, "body" | "form">): Promise<unknown> {
  return requestJson(req);
}

/**
 * Performs the request. Request URLs may carry API keys in the query string
 * (YouTube), so URLs are never included in errors or logs.
 */
async function requestJson(req: JsonRequest): Promise<unknown> {
  const signal = timeoutSignal(req.timeoutMs, req.signal);
  let res: Response;
  const hasBody = req.body !== undefined;
  const contentType = req.form ? "application/x-www-form-urlencoded" : "application/json";
  try {
    res = await fetch(req.url, {
      method: hasBody ? "POST" : "GET",
      headers: { ...(hasBody ? { "Content-Type": contentType } : {}), ...req.headers },
      body: hasBody
        ? req.form
          ? new URLSearchParams(req.body as Record<string, string>).toString()
          : JSON.stringify(req.body)
        : undefined,
      signal,
      cache: "no-store",
    });
  } catch (err) {
    if (req.signal?.aborted) throw new ProviderError("aborted", "The search was cancelled.");
    if (isAbortLike(err)) {
      throw new ProviderError("timeout", `${req.providerName} did not respond in time.`);
    }
    throw new ProviderError("unavailable", `${req.providerName} could not be reached.`);
  }

  if (!res.ok) {
    // The body is inspected for classification only and never exposed.
    const bodyText = await res.text().catch(() => "");
    // xAI answers an invalid key with HTTP 400 "Incorrect API key provided".
    const head = bodyText.slice(0, 800);
    const keyProblem =
      (res.status === 400 && /api[ -]?key|keyInvalid|OAuthException|access token/i.test(head)) ||
      /"code"\s*:\s*190\b/.test(head);
    // Meta Graph API throttling error codes (4, 17, 32, 341, 613).
    if (/"code"\s*:\s*(?:4|17|32|341|613)\b/.test(head) && res.status < 500) {
      throw new ProviderError("rate_limit", `${req.providerName} rate limit reached. Try again later.`, res.status);
    }
    if (res.status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(head)) {
      throw new ProviderError("rate_limit", `${req.providerName} daily quota or rate limit reached. Try again later.`, res.status);
    }
    if (res.status === 401 || res.status === 403 || keyProblem) {
      throw new ProviderError(
        "auth",
        `${req.providerName} rejected the configured API key or the account lacks access to this feature.`,
        res.status,
      );
    }
    if (res.status === 429 || res.status === 432 || res.status === 433) {
      throw new ProviderError(
        "rate_limit",
        `${req.providerName} rate limit or usage quota reached. Try again later.`,
        res.status,
      );
    }
    if (res.status >= 500) {
      throw new ProviderError("upstream", `${req.providerName} is temporarily unavailable.`, res.status);
    }
    throw new ProviderError("upstream", `${req.providerName} rejected the request (HTTP ${res.status}).`, res.status);
  }

  try {
    const text = await res.text();
    return JSON.parse(req.bigIntKeys?.length ? quoteBigInts(text, req.bigIntKeys) : text);
  } catch (err) {
    if (isAbortLike(err)) {
      throw new ProviderError("timeout", `${req.providerName} did not respond in time.`);
    }
    throw new ProviderError("invalid_response", `${req.providerName} returned an unreadable response.`);
  }
}

/** Runs a promise with a timeout, rejecting with a ProviderError. */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ProviderError("timeout", `${label} did not respond in time.`)),
      timeoutMs,
    );
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
