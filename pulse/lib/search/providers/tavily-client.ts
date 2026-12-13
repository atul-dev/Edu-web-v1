import "server-only";
import { z } from "zod";
import { postJson, ProviderError } from "@/lib/utils/http";

/**
 * Minimal Tavily Search client (POST https://api.tavily.com/search).
 * Only documented parameters are used. See README for details.
 */

export const TAVILY_ENDPOINT = "https://api.tavily.com/search";

export interface TavilySearchParams {
  query: string;
  topic?: "general" | "news";
  search_depth?: "basic" | "advanced" | "fast" | "ultra-fast";
  max_results?: number;
  time_range?: "day" | "week" | "month" | "year";
  start_date?: string;
  end_date?: string;
  include_images?: boolean;
  include_domains?: string[];
  exclude_domains?: string[];
  include_published_date?: boolean;
}

const tavilyImageSchema = z.union([z.string(), z.object({ url: z.string() }).passthrough()]);

const tavilyResultSchema = z
  .object({
    title: z.string().nullish(),
    url: z.string(),
    content: z.string().nullish(),
    score: z.number().nullish(),
    published_date: z.string().nullish(),
    images: z.array(tavilyImageSchema).nullish(),
  })
  .passthrough();

const tavilyResponseSchema = z
  .object({
    query: z.string().nullish(),
    results: z.array(z.unknown()),
    images: z.array(tavilyImageSchema).nullish(),
    response_time: z.union([z.number(), z.string()]).nullish(),
  })
  .passthrough();

export type TavilyResult = z.infer<typeof tavilyResultSchema>;

export interface TavilyResponse {
  results: TavilyResult[];
}

export async function tavilySearch(
  apiKey: string,
  params: TavilySearchParams,
  opts: { timeoutMs: number; signal?: AbortSignal; providerName: string },
): Promise<TavilyResponse> {
  const json = await postJson({
    url: TAVILY_ENDPOINT,
    headers: { Authorization: `Bearer ${apiKey}` },
    body: { search_depth: "basic", ...params },
    timeoutMs: opts.timeoutMs,
    signal: opts.signal,
    providerName: opts.providerName,
  });
  const parsed = tavilyResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new ProviderError("invalid_response", `${opts.providerName} returned an unexpected response.`);
  }
  // Validate results individually so one malformed entry does not drop the rest.
  const results: TavilyResult[] = [];
  for (const raw of parsed.data.results) {
    const r = tavilyResultSchema.safeParse(raw);
    if (r.success) results.push(r.data);
  }
  return { results };
}

export function firstImageUrl(images: TavilyResult["images"]): string | null {
  if (!images) return null;
  for (const img of images) {
    const url = typeof img === "string" ? img : img.url;
    if (typeof url === "string") return url;
  }
  return null;
}

/** Runs several queries concurrently; individual query failures are tolerated. */
export async function tavilyMultiSearch(
  apiKey: string,
  queries: TavilySearchParams[],
  opts: { timeoutMs: number; signal?: AbortSignal; providerName: string },
): Promise<{ results: TavilyResult[]; errors: ProviderError[] }> {
  const settled = await Promise.allSettled(queries.map((q) => tavilySearch(apiKey, q, opts)));
  const results: TavilyResult[] = [];
  const errors: ProviderError[] = [];
  for (const s of settled) {
    if (s.status === "fulfilled") results.push(...s.value.results);
    else
      errors.push(
        s.reason instanceof ProviderError
          ? s.reason
          : new ProviderError("upstream", `${opts.providerName} search failed.`),
      );
  }
  // If every query failed, surface the most informative error.
  if (results.length === 0 && errors.length === queries.length && errors.length > 0) {
    const priority = ["auth", "rate_limit", "aborted", "timeout", "upstream", "invalid_response", "unavailable"];
    errors.sort((a, b) => priority.indexOf(a.code) - priority.indexOf(b.code));
    throw errors[0];
  }
  return { results, errors };
}
