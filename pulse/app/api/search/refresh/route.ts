import { handleSearchRequest } from "@/lib/api/search-handler";

/** Worst case: expansion (15s) + slowest provider (~61s) + AI analysis (45s). */
export const maxDuration = 150;

/** POST /api/search/refresh: same as /api/search but ignores cached results. */
export async function POST(request: Request): Promise<Response> {
  return handleSearchRequest(request, { bypassCache: true });
}
