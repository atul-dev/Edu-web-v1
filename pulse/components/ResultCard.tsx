"use client";

import { ArrowUpRight, Eye, Heart, MessageCircle, Repeat2 } from "lucide-react";
import type { NormalizedResult, SearchResult } from "@/lib/types/search";
import { SOURCE_LABELS } from "@/lib/types/search";
import { formatRelativeTime } from "@/lib/utils/time";
import { formatCount } from "@/lib/format";
import { SourceIcon } from "./SourceIcon";

type CardResult = NormalizedResult & Partial<Pick<SearchResult, "summary" | "alsoCoveredBy">>;

function Stat({ icon: Icon, value, label }: { icon: typeof Heart; value: number | null; label: string }) {
  if (value === null) return null;
  return (
    <span className="inline-flex items-center gap-1" title={`${value.toLocaleString()} ${label}`}>
      <Icon aria-hidden className="size-3.5" />
      <span>{formatCount(value)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function ResultCard({ result, now }: { result: CardResult; now: Date }) {
  const { engagement: e } = result;
  const heading = result.title ?? result.snippet;
  const showSnippet = !!result.title && !!result.snippet;
  const byline = result.source === "web" ? result.domain : result.author ?? (result.authorHandle ? `@${result.authorHandle}` : null);
  const handle = result.source !== "web" && result.authorHandle && result.author !== `@${result.authorHandle}` ? `@${result.authorHandle}` : null;
  const hasEngagement = e.likes !== null || e.comments !== null || e.shares !== null || e.views !== null;

  return (
    <article
      data-testid="result-card"
      data-source={result.source}
      className="group relative flex gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5"
    >
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <SourceIcon source={result.source} className="size-3.5" />
            {SOURCE_LABELS[result.source]}
          </span>
          {byline && (
            <>
              <span aria-hidden>·</span>
              <span className="max-w-[14rem] truncate">{byline}</span>
            </>
          )}
          {handle && <span className="max-w-[10rem] truncate">{handle}</span>}
          <span aria-hidden>·</span>
          <time dateTime={result.publishedAt ?? undefined} title={result.publishedAt ? new Date(result.publishedAt).toLocaleString() : undefined}>
            {formatRelativeTime(result.publishedAt, now)}
          </time>
        </div>

        <h3 className={`text-ink ${result.title ? "text-[17px] font-semibold leading-snug" : "text-[15px] leading-relaxed"} break-words`}>
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            referrerPolicy="no-referrer"
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-has-[a:focus-visible]:ring-2"
          >
            <span className={result.title ? "line-clamp-3" : "line-clamp-5"}>{heading}</span>
          </a>
        </h3>

        {result.summary && (
          <p className="mt-2 flex gap-2 text-[14.5px] leading-relaxed text-ink/90">
            <span aria-hidden className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" />
            <span>
              <span className="sr-only">AI summary: </span>
              {result.summary}
            </span>
          </p>
        )}
        {showSnippet && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{result.snippet}</p>}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
            {hasEngagement && (
              <>
                <Stat icon={Heart} value={e.likes} label="likes" />
                <Stat icon={MessageCircle} value={e.comments} label={result.source === "x" ? "replies" : "comments"} />
                <Stat icon={Repeat2} value={e.shares} label={result.source === "x" ? "reposts" : "shares"} />
                <Stat icon={Eye} value={e.views} label="views" />
              </>
            )}
            {result.alsoCoveredBy && result.alsoCoveredBy.length > 0 && (
              <span title={`Also covered by ${result.alsoCoveredBy.join(", ")}`}>
                Also covered by {result.alsoCoveredBy.length} other source{result.alsoCoveredBy.length > 1 ? "s" : ""}
              </span>
            )}
            {result.discoveryMethod === "web_index" && result.source !== "web" && <span>Found via web index</span>}
          </div>
          <span
            aria-hidden
            className="relative inline-flex h-8 items-center gap-1 rounded-full border border-line px-3 text-[13px] font-medium text-ink transition-colors group-hover:border-line-strong group-hover:bg-surface-2"
          >
            Open <ArrowUpRight className="size-3.5" />
          </span>
        </div>
      </div>
      {result.imageUrl && (
        // Arbitrary third-party hosts: next/image would proxy every image through
        // our server, so a plain lazy <img> with no referrer is used instead.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={result.imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="hidden size-24 shrink-0 rounded-xl border border-line object-cover sm:block"
          onError={(ev) => {
            ev.currentTarget.style.display = "none";
          }}
        />
      )}
    </article>
  );
}
