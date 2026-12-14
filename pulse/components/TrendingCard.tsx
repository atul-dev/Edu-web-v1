import Link from "next/link";
import { ArrowUpRight, Eye, Heart, MessageCircle, Search, Share2, Zap } from "lucide-react";
import type { TrendingItem } from "@/lib/types/trending";
import { TRENDING_PLATFORM_LABELS } from "@/lib/types/trending";
import { formatCount } from "@/lib/format";
import { formatRelativeTime } from "@/lib/utils/time";
import { searchHref } from "@/lib/search-href";

function formatDuration(seconds: number | null): string | null {
  if (seconds === null || seconds <= 0) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** The topic to search across platforms for an item: its most specific hashtag, else its title. */
export function crossSearchTopic(item: TrendingItem): string | null {
  const tag = item.hashtags.find((h) => !/^#(fyp|foryou|foryoupage|viral|trending|reels|shorts|explore)$/i.test(h));
  if (tag) return tag;
  if (!item.title) return null;
  const words = item.title.replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/\s+/).filter(Boolean).slice(0, 6).join(" ");
  return words.length >= 2 ? words.slice(0, 100) : null;
}

function Metric({ icon: Icon, label, value }: { icon: typeof Eye; label: string; value: number | null }) {
  if (value === null) return null;
  return (
    <div className="min-w-0" title={`${value.toLocaleString("en-US")} ${label.toLowerCase()}`}>
      <dt className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted">
        <Icon aria-hidden className="size-3" />
        {label}
      </dt>
      <dd className="text-[15px] font-semibold tabular-nums text-ink">{formatCount(value)}</dd>
    </div>
  );
}

export function TrendingCard({ item, now }: { item: TrendingItem; now: Date }) {
  const m = item.metrics;
  const hasNumbers = m.views !== null || m.likes !== null || m.comments !== null || m.shares !== null;
  const duration = formatDuration(item.durationSeconds);
  const crossTopic = crossSearchTopic(item);
  const platform = TRENDING_PLATFORM_LABELS[item.platform];
  const heading = item.title ?? item.text ?? `${platform} post`;

  return (
    <article
      data-testid="trending-card"
      data-platform={item.platform}
      className="flex gap-3 rounded-2xl border border-line bg-surface p-4 sm:gap-4 sm:p-5"
    >
      <div aria-hidden className="w-7 shrink-0 pt-0.5 text-right font-serif text-2xl leading-none text-muted sm:w-9 sm:text-3xl">
        {item.rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] font-semibold leading-snug text-ink">
              <span className="sr-only">Rank {item.rank}: </span>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                referrerPolicy="no-referrer"
                className="line-clamp-3 break-words hover:underline"
              >
                {heading}
              </a>
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted">
              {item.author && <span className="max-w-[14rem] truncate">{item.author}</span>}
              {item.author && <span aria-hidden>·</span>}
              <time dateTime={item.publishedAt ?? undefined}>{formatRelativeTime(item.publishedAt, now)}</time>
              {duration && (
                <>
                  <span aria-hidden>·</span>
                  <span>
                    <span className="sr-only">Duration </span>
                    {duration}
                  </span>
                </>
              )}
            </p>
          </div>
          {item.thumbnailUrl && (
            // Platform CDN thumbnails; plain <img> avoids proxying them through our server.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.thumbnailUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="hidden aspect-video w-36 shrink-0 rounded-lg border border-line object-cover sm:block"
            />
          )}
        </div>

        {hasNumbers ? (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 min-[420px]:grid-cols-4" data-testid="trending-metrics">
            <Metric icon={Eye} label="Views" value={m.views} />
            <Metric icon={Heart} label="Likes" value={m.likes} />
            <Metric icon={MessageCircle} label="Comments" value={m.comments} />
            <Metric icon={Share2} label="Shares" value={m.shares} />
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-muted" data-testid="no-metrics">
            Numbers unavailable — found via web index.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {item.viewsPerHour !== null && (
            <span
              className="inline-flex h-7 items-center gap-1 rounded-full bg-accent/10 px-2.5 text-[12.5px] font-semibold text-accent"
              title={`${item.viewsPerHour.toLocaleString("en-US")} views per hour on average since posting`}
              data-testid="views-per-hour"
            >
              <Zap aria-hidden className="size-3.5" />
              {formatCount(item.viewsPerHour)} views/hr
            </span>
          )}
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            referrerPolicy="no-referrer"
            className="inline-flex h-8 items-center gap-1 rounded-full border border-line px-3 text-[13px] font-medium text-ink hover:border-line-strong hover:bg-surface-2"
          >
            Open on {platform} <ArrowUpRight aria-hidden className="size-3.5" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          {crossTopic && (
            <Link
              href={searchHref(crossTopic)}
              className="inline-flex h-8 max-w-full items-center gap-1 rounded-full border border-line px-3 text-[13px] font-medium text-ink hover:border-line-strong hover:bg-surface-2"
              title={`Search "${crossTopic}" on X, Instagram, TikTok, YouTube, Facebook and the web`}
            >
              <Search aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">Search across platforms</span>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
