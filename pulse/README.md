# Pulse

**An AI-powered real-time trend discovery search engine.**
*See what the internet is talking about.*

Type a topic, such as *AI agents*, *IPL*, *Bollywood* or *sneakers*. Pulse expands it into a few related searches and queries X, YouTube, TikTok, Instagram, Facebook and the web at the same time. It then removes duplicates and spam, ranks what is left by relevance, freshness and engagement, and writes a short "What's trending" overview with a one-line summary for every result. Every result links to the original post or article.

Pulse is honest about its data. A source that is not configured or that fails is reported as such. Timestamps are never guessed. Engagement numbers are shown only when a provider reports them. Results found through a web index rather than a platform API are labelled as such and never show numbers.

The **Trending now** bar (YouTube | TikTok | Instagram | Facebook) opens `/trending`, a per-platform feed of what is taking off, with views, likes, comments, shares and views-per-hour wherever the platform's official API provides them.

---

## Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Technology stack](#technology-stack)
4. [Prerequisites](#prerequisites)
5. [Installation](#installation)
6. [Environment variables](#environment-variables)
7. [API provider setup](#api-provider-setup)
8. [Trending feeds](#trending-feeds)
9. [Local development](#local-development)
10. [Running tests](#running-tests)
11. [Production build](#production-build)
12. [Deploying to Vercel](#deploying-to-vercel)
13. [Known limitations](#known-limitations)
14. [API cost considerations](#api-cost-considerations)

---

## Features

- **Minimal search homepage.** It has a serif *Pulse* wordmark, a large keyboard-friendly search bar with a clear button, curated topic suggestions and a dark/light toggle.
- **AI topic expansion.** 3–5 related queries plus keywords, hashtags, people, companies, products and events. The original intent is preserved and the expansion is capped and validated.
- **Six independent providers run concurrently,** each with its own timeout:
  - **X**: xAI Responses API with the server-side `x_search` tool.
  - **Instagram**: public posts, reels and hashtag pages discovered through Tavily, restricted to `instagram.com`.
  - **TikTok**: the official TikTok Research API (keyword query, real counts) when configured; otherwise public TikTok videos and tag pages discovered through Tavily, restricted to `tiktok.com`.
  - **YouTube**: YouTube Data API v3 (`search.list` + `videos.list`) with real view, like and comment counts.
  - **Facebook**: public reels, videos and posts discovered through Tavily, restricted to `facebook.com` (Meta has no public discovery API).
  - **Web and news**: Tavily Search with automatic 24h → 72h → 7-day window widening, which the UI discloses.
- **Progressive results.** Results are streamed as newline-delimited JSON. Each source's results appear as soon as that source finishes, and the final ranked list replaces them.
- **AI processing pipeline:** normalization (Zod-validated common schema), duplicate detection (canonical URLs, X post ids, near-identical headlines), spam and irrelevance filtering, relevance ranking, one-line summaries and the "What's trending" summary. Spam, relevance, summaries and the trend summary come from one batched LLM call.
- **Trending now** (`/trending`): platform tabs for YouTube, TikTok, Instagram and Facebook, a region selector (default India), ranked cards with views, likes, comments, shares and **views per hour since posting**, feed totals, sorting by any available metric, the feed's most common hashtags and a **Search across platforms** link on every card. That link supports the "if it works on TikTok, check Instagram" workflow. Every feed is labelled with its data source (official API or web index), and each is cached for 30 minutes. See [Trending feeds](#trending-feeds).
- **Source tabs** (All | X | Instagram | TikTok | YouTube | Facebook | Web) with counts. Filtering happens client-side with no extra request. A failed source shows as unavailable without breaking the other tabs.
- **Honest states:** a loading skeleton with a live status line, an empty state with suggestions, a partial-failure banner with Retry, and an explicit "not configured" state.
- **Relative times:** *Just now*, *5m ago*, *2h ago*, *1d ago*, *1w ago*, or *Date unavailable* when no date is known.
- **15-minute topic cache.** It is in memory, or in Redis via Upstash or Vercel KV. Partial failures are cached for only 2 minutes, and searches where every source failed are never cached.
- **Dark mode** follows the system preference, can be switched manually, persists, and does not flash on load.
- **Responsive and accessible.** Verified at 360, 390, 768, 1024 and 1440 px. The page uses semantic HTML, ARIA tabs with arrow-key navigation, visible focus states and a skip link.
- **Security.** Keys stay server-side, input is validated, requests are rate limited and capped by a paid-search budget, errors are safe to show, URLs are validated, external links use `noopener noreferrer`, and the AI prompts are hardened against prompt injection.

## Architecture

```
app/
  page.tsx                  Homepage (static)
  search/page.tsx           Results page (client view inside <Suspense>)
  trending/page.tsx         "Trending now" feeds (client view inside <Suspense>)
  api/trending/route.ts     GET ?platform=youtube|tiktok|instagram|facebook&region=IN: one feed (cached 30 min)
  api/search/route.ts       POST: streams NDJSON search events (cached)
  api/search/refresh/       POST: same, bypassing the cache (Retry)
  api/search/expand/        POST: topic expansion only
  api/health/route.ts       GET: which integrations are configured (booleans only)
components/                 SearchBar, SearchView, ResultCard, SourceTabs, TrendingSummary,
                            TrendingChips, LoadingSkeleton, EmptyState, ProviderNotices, ThemeToggle, …
                            TrendingNav, TrendingView, TrendingCard
hooks/useSearchStream.ts    Client NDJSON reader + reducer (progressive rendering, cancel, timeout)
hooks/useTrendingFeed.ts    Client fetch for one trending feed (abort, timeout, retry)
lib/
  search/
    providers/types.ts      SearchProvider contract (add a source = implement this + register it)
    providers/x-provider.ts, instagram-provider.ts, web-provider.ts, tavily-client.ts, index.ts
    providers/platform-providers.ts  YouTube, TikTok and Facebook topic-search sources
    search-orchestrator.ts  cache → expand → providers (allSettled + timeouts) → dedupe → AI → rank → cache
    topic-expander.ts, normalizer.ts, deduplicator.ts, ranking.ts
  platforms/youtube.ts      YouTube Data API v3 client (mostPopular chart, search, video statistics)
  platforms/tiktok.ts       TikTok Research API client (client-credentials token, video query)
  platforms/instagram-graph.ts  Instagram Graph API hashtag search + top_media
  platforms/web-index.ts    Tavily discovery restricted to tiktok.com / instagram.com / facebook.com (no numbers)
  trending/feeds.ts         Per-platform trending feeds: fallbacks, ranking, views/hour, hashtags, cache
  trending/regions.ts       Supported regions; TikTok's India fallback
  ai/provider.ts            LLM abstraction (Anthropic or OpenAI), structured JSON output
  ai/anthropic.ts, ai/openai.ts, ai/result-analyzer.ts
  cache/cache.ts            MemoryCache / RedisRestCache
  validation/schemas.ts     Zod schemas for requests, results and LLM outputs
  types/search.ts, types/trending.ts  Shared types
```

**How a search runs**

1. `POST /api/search {topic}`. The body is validated with Zod (1–100 characters, no control characters, strict keys), then the per-IP rate limit is checked.
2. Pulse checks the cache using the normalized topic. On a hit it returns the cached result immediately with no paid API calls.
3. The global hourly budget is checked.
4. The topic is expanded with the LLM, or with a heuristic when no LLM is available. Expansions are cached for 1 hour.
5. X, Instagram, TikTok, YouTube, Facebook and Web run concurrently. `Promise.allSettled` and a timeout per provider mean that one failure never fails the search. Each provider's status and results are streamed to the browser as soon as they arrive.
6. Results are normalized and validated with Zod. Pulse then takes a balanced candidate set (at most 60) and deduplicates it.
7. One LLM call returns relevance, spam and a summary for each result, plus the trending bullets. Spam and irrelevant results are removed. If no LLM is configured or the call fails, Pulse ranks heuristically and says so.
8. Results are ranked by relevance (50%), freshness (22%, 24-hour half-life), engagement (14%, log-scaled, re-weighted when a source reports none) and quality/credibility (14%). Results with very low relevance are pushed down.
9. The response is cached and the `final` event is streamed.

## Technology stack

- **Next.js 16** (App Router, Route Handlers, Turbopack), **React 19**, **TypeScript** (strict)
- **Tailwind CSS 4**, **Lucide** icons, self-hosted **Instrument Serif** (wordmark and headings) and **Inter** (UI) fonts via Fontsource
- **Zod 4** for all input, provider and LLM output validation
- **@anthropic-ai/sdk** / **openai** behind a common `LlmProvider` interface
- **xAI Responses API** (`x_search`) and **Tavily Search API**, called with `fetch`
- **Vitest** for unit and integration tests and **Playwright** for browser tests

## Prerequisites

- Node.js **20.9+** (developed on Node 22)
- npm 10+
- API keys. All are optional, but at least Tavily is needed for meaningful results; see below.

## Installation

```bash
cd pulse
npm install
cp .env.example .env.local   # then fill in your keys
```

## Environment variables

| Variable | Required? | Enables | Without it |
|---|---|---|---|
| `TAVILY_API_KEY` | **Recommended** | Web search **and** web-index discovery for Instagram, TikTok and Facebook | Web and Facebook (and Instagram/TikTok unless their APIs are set) show "not configured" |
| `XAI_API_KEY` | Optional | X search | X shows "not configured" |
| `YOUTUBE_API_KEY` | Recommended | YouTube trending feed and YouTube search, with real views, likes and comments | YouTube shows "not configured" |
| `TIKTOK_CLIENT_KEY` + `TIKTOK_CLIENT_SECRET` | Optional (approved researchers only) | TikTok Research API: real views, likes, comments and shares | TikTok uses web-index discovery (no numbers) if `TAVILY_API_KEY` is set |
| `INSTAGRAM_ACCESS_TOKEN` + `INSTAGRAM_BUSINESS_ACCOUNT_ID` | Optional (Meta App Review) | Instagram trending feed from the Graph API hashtag search: real likes and comments | Instagram trending uses web-index discovery (no numbers) |
| `INSTAGRAM_TRENDING_HASHTAGS`, `META_GRAPH_API_VERSION` | Optional | Hashtags watched (default `trending,viral,reels`, at most 5) and Graph API version (default `v26.0`) | Defaults |
| `ANTHROPIC_API_KEY` *or* `OPENAI_API_KEY` | Optional (recommended) | AI topic expansion, spam and relevance filtering, one-line summaries, "What's trending" | Heuristic expansion and ranking; no summaries or trend bullets (the UI says so) |
| `LLM_PROVIDER` | Optional | Pick `anthropic` or `openai` when both keys are set | Anthropic is preferred |
| `ANTHROPIC_MODEL` / `OPENAI_MODEL` / `XAI_MODEL` | Optional | Override models | Defaults: `claude-opus-5-5`, `gpt-5-mini`, `grok-4.7` |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`/`KV_REST_API_TOKEN`) | Optional | Shared Redis cache | In-memory cache per server instance |
| Limits (`RATE_LIMIT_PER_MINUTE`, `MAX_UNCACHED_SEARCHES_PER_HOUR`, timeouts, result caps) | Optional | Tuning | Sensible defaults (see `.env.example`) |

Keys are read only in server modules, which import `server-only`. They are never sent to the browser, never logged and never included in error messages. Do **not** use `NEXT_PUBLIC_` for any of them. `GET /api/health` reports which integrations are configured as booleans only.

## API provider setup

### Tavily (web and Instagram discovery)
1. Create a key at <https://app.tavily.com> and set `TAVILY_API_KEY`.
2. Pulse calls `POST https://api.tavily.com/search` (Bearer auth) with documented parameters only: `query`, `topic` (`news`/`general`), `search_depth: "basic"`, `max_results`, `time_range` / `start_date`, `include_images`, `include_published_date`, `include_domains` / `exclude_domains`.
3. **Instagram** discovery uses `include_domains: ["instagram.com"]` and keeps only `/p/…`, `/reel/…` and `/explore/tags/…` URLs. Login pages and profile pages are dropped. Instagram is never contacted or scraped.

### xAI (X search)
1. Create a key at <https://console.x.ai> and set `XAI_API_KEY`. The account must have access to the server-side `x_search` tool.
2. Pulse calls `POST https://api.x.ai/v1/responses` with `tools: [{ "type": "x_search", "from_date": "YYYY-MM-DD" }]`, `include: ["no_inline_citations"]` and `max_turns`.
3. Grok runs the X searches and returns the retrieved posts as JSON. Because this is model output, Pulse checks every post:
   - the URL must be a real X status URL;
   - when the response includes citations, the post must be among them;
   - the publication time is **derived from the post's Snowflake id**, not from model text;
   - posts outside the window are dropped, and the UI reports how many were discarded.
4. If the model did not actually run an X search (`x_search_calls == 0`), the provider reports X as unavailable instead of returning data.

### YouTube Data API v3
1. In Google Cloud, enable **YouTube Data API v3**, create an API key (restrict it to that API) and set `YOUTUBE_API_KEY`.
2. Trending: `GET https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&chart=mostPopular&regionCode=IN&maxResults=25`, which costs 1 quota unit.
3. Topic search: `GET …/search?part=snippet&type=video&q=…&publishedAfter=…&order=relevance` followed by `videos?id=…` for statistics. It runs once for 72 hours, plus a second call for 7 days when fewer than 5 videos are found.
4. Quota: 10,000 units a day. `search.list` has its own small daily allowance (about 100 calls), so caching matters. `likeCount` is missing when a creator hides likes. YouTube exposes no share counts.

### TikTok Research API (optional, restricted)
1. Apply at <https://developers.tiktok.com/products/research-api/>. **TikTok approves only researchers (mostly academic or non-profit) in eligible regions. Commercial apps are generally not eligible.**
2. Set `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`. Pulse gets a client-credentials token from `POST https://open.tiktokapis.com/v2/oauth/token/`, caches it for about 2 hours, and calls `POST https://open.tiktokapis.com/v2/research/video/query/?fields=…`.
3. Trending feed query: `region_code IN [region]` AND `view_count GTE 100000`, over the last 7 days, `max_count` 100, sorted by views. Topic search uses `keyword EQ <topic>`.
4. TikTok states that new videos can take about 48 hours to appear and that counts can lag by up to 10 days. The UI says so. Video URLs are built as `https://www.tiktok.com/@{username}/video/{id}`, and 64-bit ids are parsed without precision loss.
5. **India:** TikTok has been blocked in India since June 2020. Choosing India on the TikTok tab shows the United States feed, with a note explaining why.
6. Without the Research API, TikTok uses Tavily discovery restricted to `tiktok.com`, with no numbers, and links to TikTok's official **Creative Center** trend charts.

### Instagram Graph API (optional, restricted)
1. You need an Instagram **Business or Creator** account connected to a Facebook Page, plus a Meta app with `instagram_basic` and the **Instagram Public Content Access** feature (granted through App Review).
2. Set `INSTAGRAM_ACCESS_TOKEN` (a user access token) and `INSTAGRAM_BUSINESS_ACCOUNT_ID`.
3. Pulse calls `GET https://graph.facebook.com/v26.0/ig_hashtag_search?user_id=…&q=<tag>`, caching the hashtag id for 7 days, then `GET /{hashtag-id}/top_media?user_id=…&fields=id,caption,media_type,permalink,timestamp,like_count,comments_count`.
4. Meta allows **30 unique hashtags per account per 7 days**, so the trending feed watches only `INSTAGRAM_TRENDING_HASHTAGS` (at most 5), and topic search does **not** use the Graph API. The API gives no view counts, no usernames for hashtag media and no region, so the feed is global.
5. Without it, Instagram trending uses Tavily discovery restricted to `instagram.com`, with no numbers.

### Facebook
Meta offers **no public API** for discovering public Facebook posts or videos. The Meta Content Library is limited to approved researchers in a closed environment. Facebook is therefore web-index discovery only, using Tavily restricted to `facebook.com`, with no numbers. Facebook is never scraped.

### LLM (Anthropic or OpenAI)
- **Anthropic** uses the official SDK with structured outputs (`output_config.format` JSON schema), `effort: "low"` by default for speed and cost, and server-side refusal fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`).
- **OpenAI** uses the official SDK with Chat Completions `response_format: { type: "json_schema", strict: true }`.
- Every LLM output is validated again with Zod. Result ids are checked against the input and all strings are length-limited.

## Trending feeds

| Tab | With official access | Fallback | Numbers |
|---|---|---|---|
| YouTube | YouTube Data API most-popular chart for the region | none (shows "not configured") | Views, likes, comments; no shares |
| TikTok | Research API: last 7 days, at least 100k views, sorted by views | Tavily index of `tiktok.com` + Creative Center link | Research API: views, likes, comments, shares. Fallback: none |
| Instagram | Graph API top media for the configured hashtags (global) | Tavily index of `instagram.com` | Graph API: likes, comments. Fallback: none |
| Facebook | (no API exists) | Tavily index of `facebook.com` | none |

- **Views per hour** = views ÷ hours since posting. It is shown only when both values are known, and is never shown for future-dated items.
- **Feed totals** add up only the values that are known.
- **Top hashtags** are counted across the feed. Generic tags such as `#fyp`, `#viral` and `#reels` are ignored. Each hashtag, and the **Search across platforms** button on each card, opens a normal Pulse search over X, Instagram, TikTok, YouTube, Facebook and the web. That is how a TikTok trend can be checked on Instagram.
- Feeds are cached for 30 minutes (`TRENDING_CACHE_TTL_SECONDS`), empty feeds for 5 minutes, and errors are never cached. `/api/trending` is rate limited per IP (`TRENDING_RATE_LIMIT_PER_MINUTE`, default 30).
- **There is no mock or sample data in the app.** If a platform is not configured, its tab says so and names the variable to set.

## Local development

```bash
npm run dev          # http://localhost:3000
```

Useful checks:

```bash
curl localhost:3000/api/health
curl 'localhost:3000/api/trending?platform=youtube&region=IN'
curl -N -X POST localhost:3000/api/search -H 'content-type: application/json' -d '{"topic":"AI agents"}'
```

## Running tests

No API keys are needed. All external APIs are mocked.

```bash
npm test             # Vitest unit and integration tests
npm run test:e2e     # Playwright browser tests (builds and starts the app on :3200)
npm run typecheck
npm run lint
npm run check        # typecheck + lint + tests + production build
```

- **Unit:** topic normalization, expansion validation, result normalization, deduplication, ranking, relative times, URL validation and canonicalization, cache expiry and LRU, rate limiting, NDJSON parsing.
- **Integration:** a successful X response, Instagram search and web search (each mocked at the HTTP level); one provider failing; all providers failing; provider timeouts; unconfigured providers; AI summaries and spam removal; AI failure fallback; no LLM configured; cache hits, misses and refreshes; short TTL for partial failures; the budget guard; invalid requests (400/413/415); rate limiting (429); prompt-injection isolation; secret non-disclosure; Anthropic and OpenAI adapters.
- **Platforms and trending (integration):** the YouTube most-popular, search and statistics requests and their mapping (including hidden likes), YouTube quota and invalid-key errors, the TikTok token (form-encoded, cached), query body, 64-bit ids and error codes, Instagram Graph hashtag-id caching, media mapping and OAuth and throttling errors, web-index URL filtering with no numbers, feed ranking, views/hour, hashtag aggregation, caching, unconfigured and error states, the TikTok India fallback, `/api/trending` validation and rate limiting, and that keys never appear in responses.
- **Browser (Playwright):** the trending nav bar on the homepage, platform tabs, metrics, totals and views/hour, sorting, the region selector and the TikTok India note, "numbers unavailable" for web-index feeds, cross-platform search links, unconfigured and error states with retry, no overflow at all five widths, the real `/api/trending` with no keys, the homepage, searching with Enter and with chips, loading skeletons and status, tab filtering without refetching plus keyboard navigation, empty results, partial failure with Retry, server errors, dark mode (system preference, toggle, persistence), no horizontal overflow at 360/390/768/1024/1440 px, link security attributes, and the real API with no keys configured.

If a project-local Playwright browser is unavailable, run `npx playwright install chromium` once.

## Production build

```bash
npm run build
npm start            # http://localhost:3000
```

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Set **Root Directory** to `pulse` (this app lives in a subdirectory). The framework preset is detected as Next.js.
3. Add the environment variables (`TAVILY_API_KEY`, `XAI_API_KEY`, `YOUTUBE_API_KEY`, `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`, optionally the TikTok and Instagram credentials, and optional limits) in *Project → Settings → Environment Variables*.
4. Optional: add an Upstash Redis (or Vercel KV) integration from the Vercel Marketplace to share the cache across instances. The injected `KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_*` variables are picked up automatically.
5. Deploy. Search routes declare `maxDuration = 150` seconds, and Fluid Compute supports this on all plans.
6. Check `https://<your-app>/api/health`.
7. Recommended: add a Vercel Firewall rate-limit rule on `/api/search*` and `/api/trending`, because the built-in limiter runs per instance.

Or from the CLI: `cd pulse && npx vercel` (preview) and `npx vercel --prod`.

## Known limitations

- **Real numbers depend on official access.** With only Tavily, the TikTok, Instagram and Facebook feeds are lists of publicly indexed pages with **no numbers**. Pulse deliberately does not parse counts from page snippets, because they are unverified and stale. YouTube numbers need only a free API key. TikTok numbers need the Research API, which TikTok restricts to approved researchers. Instagram numbers need Graph API access through Meta App Review. Facebook has no API for this.
- **The TikTok Research API is not real-time:** videos can take about 48 hours to appear and counts can lag by up to 10 days. It also returns at most 100 videos per query. The feed sorts those by views, so it is "top among matches", not TikTok's own ranking.
- **TikTok does not operate in India.** India falls back to the US TikTok feed, with a note.
- **Instagram Graph hashtag search** is capped at 30 unique hashtags per 7 days, gives no views, usernames or region, and covers only the configured hashtags.
- **The live integrations for YouTube, TikTok and the Instagram Graph API are verified only against mocked HTTP responses** built from their documented formats. No real keys were available during development. Check them with real keys before relying on them.
- **Instagram coverage is partial.** There is no public Instagram search API. Pulse shows only what Tavily has indexed from instagram.com. Dates are often unavailable, engagement is never shown, and results can lag behind Instagram itself.
- **X data comes through Grok.** The xAI API does not return structured engagement fields. Counts are what Grok's `x_search` reported at query time. Pulse validates post URLs, cross-checks them against citations and derives timestamps from post ids, but counts cannot be verified independently. The `x_search` date filter is day-granular, so the primary X window is "since 3 days ago (UTC)" rather than an exact 24 hours.
- **The suggested topics are curated and static,** not live trend data. `lib/trending/suggestions.ts` defines a `TopicSuggestionSource` interface for a future live source.
- **Rate limits and budget counters are per instance** in serverless deployments. Use platform rate limiting for hard guarantees.
- **The in-memory cache is per instance.** Configure Redis to share it.
- **AI summaries can be imperfect.** Prompts forbid adding facts, but users should open the original sources, as the UI notes.
- **Live verification:** the automated suite uses mocked API responses. With real keys, run a few searches and check `/api/health`.

## API cost considerations

For each **uncached** search (defaults):

| Step | Calls | Notes |
|---|---|---|
| Topic expansion | 1 LLM call (small) | Cached 1 hour per topic |
| Web | 3 Tavily basic searches (1 credit each), up to 9 + 1 if the window has to widen | Stops widening once 8 results are found |
| Instagram | 2–3 Tavily basic searches | `time_range: week` |
| X | 1 xAI request (2 if widening to 7 days); `max_turns` 3 | xAI bills **$5 per 1k posts fetched** plus model tokens |
| TikTok | Research API: 1 query (plus a token about every 2 hours). Fallback: 2–3 Tavily basic searches | Research API: 1,000 requests a day |
| YouTube | 1–2 `search.list` + 1–2 `videos.list` | `search.list` is about 100 calls a day by default |
| Facebook | 2–3 Tavily basic searches | |
| Analysis | 1 LLM call over at most 60 results | Batched relevance, spam, summaries and trend summary |

Controls: the 15-minute cache; `MAX_UNCACHED_SEARCHES_PER_HOUR` (default 120, returns a clear error when reached); `RATE_LIMIT_PER_MINUTE` per IP; result caps; provider timeouts; `XAI_MAX_TURNS`; `AI_EFFORT`. Tavily's free tier is 1,000 credits a month, so expect roughly 6–13 credits per uncached search.

Trending feeds (each cached for 30 minutes per platform and region): YouTube costs 1 quota unit. TikTok costs 1 Research API request, or 3 Tavily credits for the fallback. Instagram costs 1 Graph call per watched hashtag (plus a hashtag lookup once a week), or 3 Tavily credits for the fallback. Facebook costs 3 Tavily credits.
