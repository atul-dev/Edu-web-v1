"use client";

import { useCallback, useEffect, useState } from "react";
import type { TrendingFeed, TrendingPlatform } from "@/lib/types/trending";

export type TrendingFetchState =
  | { status: "loading"; feed: null; error: null }
  | { status: "done"; feed: TrendingFeed; error: null }
  | { status: "error"; feed: null; error: string };

const CLIENT_TIMEOUT_MS = 60_000;

export function useTrendingFeed(platform: TrendingPlatform, region: string) {
  const [state, setState] = useState<{ key: string; value: TrendingFetchState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${platform}:${region}:${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, CLIENT_TIMEOUT_MS);
    const params = new URLSearchParams({ platform, region });
    fetch(`/api/trending?${params}`, { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as (TrendingFeed & { error?: string }) | null;
        if (!res.ok || !body || body.error) throw new Error(body?.error ?? `Request failed (${res.status}).`);
        setState({ key, value: { status: "done", feed: body, error: null } });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted && !timedOut) return; // superseded or unmounted
        const message = timedOut
          ? "The request timed out."
          : err instanceof TypeError
            ? "Could not reach Pulse. Check your connection."
            : err instanceof Error
              ? err.message
              : "Could not load trends.";
        setState({ key, value: { status: "error", feed: null, error: message } });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [platform, region, key]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const value: TrendingFetchState = state && state.key === key ? state.value : { status: "loading", feed: null, error: null };
  return { state: value, retry };
}
