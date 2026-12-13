import { connection } from "next/server";
import { config } from "@/lib/config";
import { getCache } from "@/lib/cache/cache";

/**
 * GET /api/health: reports which integrations are configured (booleans only,
 * never key values) so operators can verify a deployment.
 */
export async function GET(): Promise<Response> {
  await connection(); // evaluate at request time, not at build time
  const tavily = !!config.keys.tavily;
  return Response.json(
    {
      status: "ok",
      providers: {
        x: { configured: !!config.keys.xai, via: "xAI Responses API (x_search tool)" },
        instagram: { configured: tavily, via: "Tavily web index (instagram.com), not the Instagram API" },
        web: { configured: tavily, via: "Tavily Search API" },
      },
      ai: { provider: config.llmProvider },
      cache: getCache().kind,
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
