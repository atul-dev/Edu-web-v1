# Pulse

**An AI-powered real-time trend discovery search engine.**
*See what the internet is talking about.*

Type a topic, such as *AI agents*, *IPL*, *Bollywood* or *sneakers*. Pulse expands it into a few related searches and queries X, publicly indexed Instagram posts and the web at the same time. It then removes duplicates and spam, ranks what is left by relevance, freshness and engagement, and writes a short "What's trending" overview with a one-line summary for every result. Every result links to the original post or article.

Pulse is honest about its data. A source that is not configured or that fails is reported as such. Timestamps are never guessed. Engagement numbers are shown only when a provider reports them. Instagram results are clearly labelled as found through a web index.

---

## Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Technology stack](#technology-stack)
4. [Prerequisites](#prerequisites)
5. [Installation](#installation)
6. [Environment variables](#environment-variables)
7. [API provider setup](#api-provider-setup)
8. [Local development](#local-development)
9. [Running tests](#running-tests)
10. [Production build](#production-build)
11. [Deploying to Vercel](#deploying-to-vercel)
12. [Known limitations](#known-limitations)
13. [API cost considerations](#api-cost-considerations)

---

## Features

- **Minimal search homepage.** It has a serif *Pulse* wordmark, a large keyboard-friendly search bar with a clear button, curated topic suggestions and a dark/light toggle.
- **AI topic expansion.** 3–5 related queries plus keywords, hashtags, people, companies, products and events. The original intent is preserved and the expansion is capped and validated.
- **Three independent providers run concurrently,** each with its own timeout:
  - **X**: xAI Responses API with the server-side `x_search` tool.
  - **Instagram**: public posts, reels and hashtag pages discovered through Tavily, restricted to `instagram.com`.
  - **Web and news**: Tavily Search with automatic 24h → 72h → 7-day window widening, which the UI discloses.
- **Progressive results.** Results are streamed as newline-delimited JSON. Each source's results appear as soon as that source finishes, and the final ranked list replaces them.
- **AI processing pipeline:** normalization (Zod-validated common schema), duplicate detection (canonical URLs, X post ids, near-identical headlines), spam and irrelevance filtering, relevance ranking, one-line summaries and the "What's trending" summary. Spam, relevance, summaries and the trend summary come from one batched LLM call.
- **Source tabs** (All | X | Instagram | Web) with counts. Filtering happens client-side with no extra request. A failed source shows as unavailable without breaking the other tabs.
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
  api/search/route.ts       POST: streams NDJSON search events (cached)
  api/search/refresh/       POST: same, bypassing the cache (Retry)
  api/search/expand/        POST: topic expansion only
  api/health/route.ts       GET: which integrations are configured (booleans only)
components/                 SearchBar, SearchView, ResultCard, SourceTabs, TrendingSummary,
                            TrendingChips, LoadingSkeleton, EmptyState, ProviderNotices, ThemeToggle, …
hooks/useSearchStream.ts    Client NDJSON reader + reducer (progressive rendering, cancel, timeout)
lib/
  search/
    providers/types.ts      SearchProvider contract (add a source = implement this + register it)
    providers/x-provider.ts, instagram-provider.ts, web-provider.ts, tavily-client.ts, index.ts
    search-orchestrator.ts  cache → expand → providers (allSettled + timeouts) → dedupe → AI → rank → cache
    topic-expander.ts, normalizer.ts, deduplicator.ts, ranking.ts
  ai/provider.ts            LLM abstraction (Anthropic or OpenAI), structured JSON output
  ai/anthropic.ts, ai/openai.ts, ai/result-analyzer.ts
  cache/cache.ts            MemoryCache / RedisRestCache
  validation/schemas.ts     Zod schemas for requests, results and LLM outputs
  types/search.ts           Shared types
```

**How a search runs**

1. `POST /api/search {topic}`. The body is validated with Zod (1–100 characters, no control characters, strict keys), then the per-IP rate limit is checked.
2. Pulse checks the cache using the normalized topic. On a hit it returns the cached result immediately with no paid API calls.
3. The global hourly budget is checked.
4. The topic is expanded with the LLM, or with a heuristic when no LLM is available. Expansions are cached for 1 hour.
5. X, Instagram and Web run concurrently. `Promise.allSettled` and a timeout per provider mean that one failure never fails the search. Each provider's status and results are streamed to the browser as soon as they arrive.
6. Results are normalized and validated with Zod. Pulse then takes a balanced candidate set (at most 45) and deduplicates it.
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
| `TAVILY_API_KEY` | **Recommended** | Web search **and** Instagram discovery | Web and Instagram show "not configured" |
| `XAI_API_KEY` | Optional | X search | X shows "not configured" |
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

### LLM (Anthropic or OpenAI)
- **Anthropic** uses the official SDK with structured outputs (`output_config.format` JSON schema), `effort: "low"` by default for speed and cost, and server-side refusal fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`).
- **OpenAI** uses the official SDK with Chat Completions `response_format: { type: "json_schema", strict: true }`.
- Every LLM output is validated again with Zod. Result ids are checked against the input and all strings are length-limited.

## Local development

```bash
npm run dev          # http://localhost:3000
```

Useful checks:

```bash
curl localhost:3000/api/health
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
- **Browser (Playwright):** the homepage, searching with Enter and with chips, loading skeletons and status, tab filtering without refetching plus keyboard navigation, empty results, partial failure with Retry, server errors, dark mode (system preference, toggle, persistence), no horizontal overflow at 360/390/768/1024/1440 px, link security attributes, and the real API with no keys configured.

If a project-local Playwright browser is unavailable, run `npx playwright install chromium` once.

## Production build

```bash
npm run build
npm start            # http://localhost:3000
```

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Set **Root Directory** to `pulse` (this app lives in a subdirectory). The framework preset is detected as Next.js.
3. Add the environment variables (`TAVILY_API_KEY`, `XAI_API_KEY`, `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`, and optional limits) in *Project → Settings → Environment Variables*.
4. Optional: add an Upstash Redis (or Vercel KV) integration from the Vercel Marketplace to share the cache across instances. The injected `KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_*` variables are picked up automatically.
5. Deploy. Search routes declare `maxDuration = 150` seconds, and Fluid Compute supports this on all plans.
6. Check `https://<your-app>/api/health`.
7. Recommended: add a Vercel Firewall rate-limit rule on `/api/search*`, because the built-in limiter runs per instance.

Or from the CLI: `cd pulse && npx vercel` (preview) and `npx vercel --prod`.

## Known limitations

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
| Analysis | 1 LLM call over at most 45 results | Batched relevance, spam, summaries and trend summary |

Controls: the 15-minute cache; `MAX_UNCACHED_SEARCHES_PER_HOUR` (default 120, returns a clear error when reached); `RATE_LIMIT_PER_MINUTE` per IP; result caps; provider timeouts; `XAI_MAX_TURNS`; `AI_EFFORT`. Tavily's free tier is 1,000 credits a month, so expect roughly 6–13 credits per uncached search.
