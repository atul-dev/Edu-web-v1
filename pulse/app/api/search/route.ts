import { handleSearchRequest } from "@/lib/api/search-handler";

/** Worst case: expansion (15s) + slowest provider (~61s) + AI analysis (45s). */
export const maxDuration = 150;

/** POST /api/search: streams NDJSON search events (cached for 15 minutes). */
export async function POST(request: Request): Promise<Response> {
  return handleSearchRequest(request, { bypassCache: false });
}
