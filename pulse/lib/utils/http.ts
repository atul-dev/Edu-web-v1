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
  body: unknown;
  headers: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
  providerName: string;
}

/** POSTs JSON and returns parsed JSON, mapping failures to ProviderError. */
export async function postJson(req: JsonRequest): Promise<unknown> {
  const signal = timeoutSignal(req.timeoutMs, req.signal);
  let res: Response;
  try {
    res = await fetch(req.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...req.headers },
      body: JSON.stringify(req.body),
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
    const keyProblem = res.status === 400 && /api[ -]?key/i.test(bodyText.slice(0, 500));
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
    return await res.json();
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
