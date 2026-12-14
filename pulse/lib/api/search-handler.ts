import "server-only";
import { config } from "@/lib/config";
import { clientKey, FixedWindowLimiter } from "@/lib/rate-limit";
import { getProviders } from "@/lib/search/providers";
import { runSearch, SearchBudgetError, type OrchestratorDeps } from "@/lib/search/search-orchestrator";
import type { SearchStreamEvent } from "@/lib/types/search";
import { ProviderError } from "@/lib/utils/http";
import { searchRequestSchema } from "@/lib/validation/schemas";

const MAX_BODY_BYTES = 2_048;

const g = globalThis as unknown as {
  __pulseLimiter?: FixedWindowLimiter;
  __pulseBudget?: FixedWindowLimiter;
};

export function getRequestLimiter(): FixedWindowLimiter {
  g.__pulseLimiter ??= new FixedWindowLimiter(config.limits.rateLimitPerMinute, 60_000);
  return g.__pulseLimiter;
}

export function getBudgetLimiter(): FixedWindowLimiter {
  g.__pulseBudget ??= new FixedWindowLimiter(config.limits.maxUncachedSearchesPerHour, 3_600_000);
  return g.__pulseBudget;
}

export function jsonError(status: number, message: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** Reads and validates a small JSON body. Returns a Response on failure. */
export async function readJsonBody(request: Request): Promise<unknown | Response> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return jsonError(415, "Expected a JSON request body.");
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return jsonError(413, "Request body is too large.");
  try {
    return JSON.parse(text);
  } catch {
    return jsonError(400, "Request body is not valid JSON.");
  }
}

/**
 * Handles POST /api/search and /api/search/refresh. Streams newline-delimited
 * JSON events so the client can render provider results as they arrive.
 */
export async function handleSearchRequest(
  request: Request,
  opts: { bypassCache: boolean; deps?: Partial<OrchestratorDeps> },
): Promise<Response> {
  const body = await readJsonBody(request);
  if (body instanceof Response) return body;
  const parsed = searchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid search request.");
  }

  const limit = getRequestLimiter().check(clientKey(request));
  if (!limit.allowed) {
    return jsonError(429, "Too many searches. Please wait a moment and try again.", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const encoder = new TextEncoder();
  const controller = new AbortController();
  request.signal.addEventListener("abort", () => controller.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(streamController) {
      let closed = false;
      const emit = (event: SearchStreamEvent) => {
        if (closed) return;
        try {
          streamController.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          closed = true;
        }
      };
      try {
        await runSearch(
          { topic: parsed.data.topic, extendedWindow: parsed.data.extendedWindow, bypassCache: opts.bypassCache },
          emit,
          controller.signal,
          {
            providers: getProviders(),
            beforeUncachedSearch: () => {
              const budget = getBudgetLimiter().check("global");
              if (!budget.allowed) throw new SearchBudgetError(budget.retryAfterSeconds);
            },
            ...opts.deps,
          },
        );
      } catch (err) {
        if (err instanceof SearchBudgetError) {
          emit({ type: "error", message: err.message, retryAfterSeconds: err.retryAfterSeconds });
        } else if (err instanceof ProviderError && err.code === "aborted") {
          // Client went away; nothing to report.
        } else {
          console.error("[pulse] search failed:", err instanceof Error ? err.name : "unknown");
          emit({ type: "error", message: "Something went wrong while searching. Please try again." });
        }
      } finally {
        closed = true;
        try {
          streamController.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      controller.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
