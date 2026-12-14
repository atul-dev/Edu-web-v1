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
        instagram: {
          configured: tavily || config.platforms.instagramGraphConfigured,
          via: config.platforms.instagramGraphConfigured
            ? "Instagram Graph API hashtag search (trending feed) + Tavily web index (topic search)"
            : "Tavily web index (instagram.com), not the Instagram API",
        },
        tiktok: {
          configured: tavily || config.platforms.tiktokConfigured,
          via: config.platforms.tiktokConfigured ? "TikTok Research API" : "Tavily web index (tiktok.com), not the TikTok API",
        },
        youtube: { configured: !!config.keys.youtube, via: "YouTube Data API v3" },
        facebook: { configured: tavily, via: "Tavily web index (facebook.com); Meta offers no public discovery API" },
        web: { configured: tavily, via: "Tavily Search API" },
      },
      ai: { provider: config.llmProvider },
      cache: getCache().kind,
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
