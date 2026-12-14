"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowUpRight, BadgeCheck, Globe2, Loader2 } from "lucide-react";
import { useTrendingFeed } from "@/hooks/useTrendingFeed";
import { useNow } from "@/hooks/useNow";
import { TRENDING_PLATFORMS, TRENDING_PLATFORM_LABELS, type TrendingItem, type TrendingPlatform } from "@/lib/types/trending";
import { DEFAULT_TRENDING_REGION, isTrendingRegion, regionName, TRENDING_REGIONS } from "@/lib/trending/regions";
import { formatCount } from "@/lib/format";
import { formatRelativeTime } from "@/lib/utils/time";
import { searchHref } from "@/lib/search-href";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";
import { TrendingNav } from "./TrendingNav";
import { TrendingCard } from "./TrendingCard";
import { SkeletonCard } from "./LoadingSkeleton";

type SortKey = "rank" | "views" | "velocity" | "likes" | "comments" | "shares";

const SORT_LABELS: Record<SortKey, string> = {
  rank: "Platform ranking",
  views: "Most views",
  velocity: "Fastest growing (views/hr)",
  likes: "Most likes",
  comments: "Most comments",
  shares: "Most shares",
};

function sortValue(item: TrendingItem, key: SortKey): number | null {
  switch (key) {
    case "views":
      return item.metrics.views;
    case "velocity":
      return item.viewsPerHour;
    case "likes":
      return item.metrics.likes;
    case "comments":
      return item.metrics.comments;
    case "shares":
      return item.metrics.shares;
    default:
      return null;
  }
}

function parsePlatform(raw: string | null): TrendingPlatform {
  return TRENDING_PLATFORMS.find((p) => p === raw) ?? "youtube";
}

function sum(items: TrendingItem[], pick: (i: TrendingItem) => number | null): number | null {
  let total = 0;
  let any = false;
  for (const i of items) {
    const v = pick(i);
    if (v !== null) {
      total += v;
      any = true;
    }
  }
  return any ? total : null;
}

export function TrendingView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const platform = parsePlatform(params.get("platform"));
  const rawRegion = (params.get("region") ?? "").toUpperCase();
  const region = isTrendingRegion(rawRegion) ? rawRegion : DEFAULT_TRENDING_REGION;
  const [sort, setSort] = useState<{ key: SortKey; for: string }>({ key: "rank", for: platform });
  const sortKey = sort.for === platform ? sort.key : "rank";
  const regionId = useId();
  const sortId = useId();
  const nowMs = useNow();

  const { state, retry } = useTrendingFeed(platform, region);
  const feed = state.feed;
  const now = useMemo(() => new Date(nowMs ?? (feed ? Date.parse(feed.fetchedAt) : 0)), [nowMs, feed]);

  const availableSorts = useMemo(() => {
    const items = feed?.items ?? [];
    return (Object.keys(SORT_LABELS) as SortKey[]).filter((k) => k === "rank" || items.some((i) => sortValue(i, k) !== null));
  }, [feed]);

  const items = useMemo(() => {
    const list = feed?.items ?? [];
    if (sortKey === "rank" || !availableSorts.includes(sortKey)) return list;
    return [...list].sort((a, b) => (sortValue(b, sortKey) ?? -1) - (sortValue(a, sortKey) ?? -1));
  }, [feed, sortKey, availableSorts]);

  const totals = useMemo(() => {
    const list = feed?.items ?? [];
    return {
      views: sum(list, (i) => i.metrics.views),
      likes: sum(list, (i) => i.metrics.likes),
      comments: sum(list, (i) => i.metrics.comments),
      shares: sum(list, (i) => i.metrics.shares),
    };
  }, [feed]);

  function setRegion(next: string) {
    const q = new URLSearchParams({ platform, region: next });
    router.replace(`${pathname}?${q}`, { scroll: false });
  }

  const label = TRENDING_PLATFORM_LABELS[platform];
  const loading = state.status === "loading";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <div className="hidden sm:block">
            <Logo size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <SearchBar size="compact" />
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-3xl text-ink sm:text-4xl">
              Trending on {label}
            </h1>
            <p className="mt-1 text-[13px] text-muted">
              {feed?.dataSource === "web_index"
                ? "What is taking off right now. Numbers are not available for this source."
                : "What is taking off right now, with the numbers behind it."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={regionId} className="text-[13px] font-medium text-muted">
              Region
            </label>
            <select
              id={regionId}
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              data-testid="region-select"
              className="h-9 rounded-full border border-line bg-surface px-3 text-[13px] text-ink hover:border-line-strong"
            >
              {TRENDING_REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <TrendingNav active={platform} region={region} />

        <section aria-labelledby="feed-heading" aria-busy={loading} className="space-y-4" data-testid="trending-feed">
          <h2 id="feed-heading" className="sr-only">
            {label} trends in {regionName(region)}
          </h2>

          <p role="status" aria-live="polite" className={loading ? "flex items-center gap-2 text-sm text-muted" : "sr-only"}>
            {loading ? (
              <>
                <Loader2 aria-hidden className="size-4 animate-spin text-accent" /> Loading {label} trends…
              </>
            ) : feed ? (
              `${feed.items.length} ${label} items loaded.`
            ) : null}
          </p>

          {loading && (
            <div className="space-y-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {state.status === "error" && (
            <div role="alert" className="rounded-2xl border border-line bg-surface p-6 text-center" data-testid="trending-error">
              <p className="font-medium text-ink">{state.error}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-bg hover:opacity-90"
              >
                Try again
              </button>
            </div>
          )}

          {feed && (feed.state === "unconfigured" || feed.state === "error") && (
            <div
              role={feed.state === "error" ? "alert" : undefined}
              data-testid={`trending-${feed.state}`}
              className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted"
            >
              <AlertTriangle aria-hidden className="mx-auto mb-2 size-5 text-muted" />
              <p className="font-medium text-ink">
                {feed.state === "unconfigured" ? `${label} trends are not set up on this server.` : `${label} trends could not be loaded.`}
              </p>
              {feed.message && <p className="mt-1">{feed.message}</p>}
              {feed.state === "error" && (
                <button
                  type="button"
                  onClick={retry}
                  className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-bg hover:opacity-90"
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {feed && (feed.state === "success" || feed.state === "empty") && (
            <>
              <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 sm:p-5" data-testid="feed-source">
                <p className="flex flex-wrap items-center gap-2 text-[13px]">
                  {feed.dataSource === "platform_api" ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      <BadgeCheck aria-hidden className="size-4 text-accent" /> {feed.sourceLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      <Globe2 aria-hidden className="size-4 text-muted" /> {feed.sourceLabel}
                    </span>
                  )}
                </p>
                <p className="text-[13px] text-muted">
                  {feed.effectiveRegion ? regionName(feed.effectiveRegion) : "Global"} · updated{" "}
                  {formatRelativeTime(feed.fetchedAt, now).toLowerCase()}
                </p>
                {feed.notes.length > 0 && (
                  <ul className="space-y-1 text-[13px] leading-relaxed text-muted" data-testid="feed-notes">
                    {feed.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
                {feed.externalLinks.length > 0 && (
                  <p className="flex flex-wrap gap-3 text-[13px]">
                    {feed.externalLinks.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-ink underline-offset-2 hover:underline"
                      >
                        {l.label} <ArrowUpRight aria-hidden className="size-3.5" />
                      </a>
                    ))}
                  </p>
                )}
              </div>

              {(totals.views !== null || totals.likes !== null) && (
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="feed-totals">
                  {(
                    [
                      ["Total views", totals.views],
                      ["Total likes", totals.likes],
                      ["Total comments", totals.comments],
                      ["Total shares", totals.shares],
                    ] as const
                  )
                    .filter(([, v]) => v !== null)
                    .map(([name, v]) => (
                      <div key={name} className="rounded-xl border border-line bg-surface px-4 py-3">
                        <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">{name}</dt>
                        <dd className="text-xl font-semibold tabular-nums text-ink" title={v!.toLocaleString("en-US")}>
                          {formatCount(v!)}
                        </dd>
                      </div>
                    ))}
                </dl>
              )}

              {feed.topHashtags.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[13px] text-muted">
                    Hashtags in this feed — search them across Instagram, TikTok, YouTube, Facebook, X and the web:
                  </p>
                  <ul className="flex flex-wrap gap-2" data-testid="top-hashtags">
                    {feed.topHashtags.map((h) => (
                      <li key={h.tag}>
                        <Link
                          href={searchHref(h.tag)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] text-ink hover:border-line-strong hover:bg-surface-2"
                        >
                          {h.tag}
                          {h.count > 1 && <span className="text-muted">×{h.count}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {feed.items.length > 0 && availableSorts.length > 1 && (
                <div className="flex items-center justify-end gap-2">
                  <label htmlFor={sortId} className="text-[13px] font-medium text-muted">
                    Sort by
                  </label>
                  <select
                    id={sortId}
                    value={sortKey}
                    onChange={(e) => setSort({ key: e.target.value as SortKey, for: platform })}
                    data-testid="sort-select"
                    className="h-9 rounded-full border border-line bg-surface px-3 text-[13px] text-ink hover:border-line-strong"
                  >
                    {availableSorts.map((k) => (
                      <option key={k} value={k}>
                        {SORT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {feed.state === "empty" ? (
                <div data-testid="trending-empty" className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">
                  <p className="font-medium text-ink">{feed.message}</p>
                  <p className="mt-1">Try another region or platform.</p>
                </div>
              ) : (
                <ol className="space-y-3" aria-label={`${label} trending items`}>
                  {items.map((item) => (
                    <li key={item.id}>
                      <TrendingCard item={item} now={now} />
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
