"use client";

import { useRef, type KeyboardEvent } from "react";
import type { ProviderStatus, SourceId } from "@/lib/types/search";
import { SOURCE_LABELS } from "@/lib/types/search";
import { SourceIcon } from "./SourceIcon";

export type TabId = "all" | SourceId;
export const TABS: TabId[] = ["all", "x", "instagram", "tiktok", "youtube", "facebook", "web"];

interface SourceTabsProps {
  active: TabId;
  onChange: (tab: TabId) => void;
  counts: Record<TabId, number>;
  providers: Partial<Record<SourceId, ProviderStatus>>;
  panelId: string;
}

function isUnavailable(p: ProviderStatus | undefined): boolean {
  return !!p && (p.state === "error" || p.state === "timeout" || p.state === "unconfigured");
}

export function SourceTabs({ active, onChange, counts, providers, panelId }: SourceTabsProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    onChange(TABS[next]);
    refs.current[TABS[next]]?.focus();
  }

  return (
    <div role="tablist" aria-label="Filter results by source" className="scrollbar-none relative -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {TABS.map((tab, i) => {
        const selected = tab === active;
        const provider = tab === "all" ? undefined : providers[tab];
        const unavailable = isUnavailable(provider);
        const pending = provider?.state === "pending" || (tab !== "all" && !provider);
        const label = tab === "all" ? "All" : SOURCE_LABELS[tab];
        return (
          <button
            key={tab}
            ref={(el) => {
              refs.current[tab] = el;
            }}
            role="tab"
            id={`tab-${tab}`}
            type="button"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab)}
            onKeyDown={(e) => onKeyDown(e, i)}
            data-testid={`tab-${tab}`}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm sm:gap-2 sm:px-4 font-medium transition-colors ${
              selected ? "bg-ink text-bg" : "text-muted hover:bg-surface-2 hover:text-ink"
            }`}
          >
            {tab !== "all" && <SourceIcon source={tab} className="hidden size-3.5 sm:block" />}
            <span>{label}</span>
            <span className={`tabular-nums ${selected ? "text-bg/70" : "text-muted"}`}>
              {unavailable ? (
                <span title={provider?.message ?? "Unavailable"}>
                  —<span className="sr-only"> unavailable</span>
                </span>
              ) : pending ? (
                <span className="sr-only">loading</span>
              ) : (
                `(${counts[tab]})`
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
