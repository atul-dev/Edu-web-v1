import { getCache } from "@/lib/cache/cache";
import { clientKey } from "@/lib/rate-limit";
import { getExpansion } from "@/lib/search/search-orchestrator";
import { getRequestLimiter, jsonError, readJsonBody } from "@/lib/api/search-handler";
import { expandRequestSchema } from "@/lib/validation/schemas";

export const maxDuration = 30;

/** POST /api/search/expand: returns the AI topic expansion for a topic. */
export async function POST(request: Request): Promise<Response> {
  const body = await readJsonBody(request);
  if (body instanceof Response) return body;
  const parsed = expandRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");

  const limit = getRequestLimiter().check(clientKey(request));
  if (!limit.allowed) {
    return jsonError(429, "Too many requests. Please wait a moment.", { "Retry-After": String(limit.retryAfterSeconds) });
  }

  const { expansion, note } = await getExpansion(parsed.data.topic, request.signal, getCache());
  return Response.json({ expansion, note }, { headers: { "Cache-Control": "no-store" } });
}
