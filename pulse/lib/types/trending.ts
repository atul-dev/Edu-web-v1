/**
 * Types for the "Trending now" feeds. Shared by server and client: no secrets.
 */
import type { Engagement } from "./search";

export const TRENDING_PLATFORMS = ["youtube", "tiktok", "instagram", "facebook"] as const;
export type TrendingPlatform = (typeof TRENDING_PLATFORMS)[number];

export const TRENDING_PLATFORM_LABELS: Record<TrendingPlatform, string> = {
  youtube: "YouTube",
  tiktok: "TikTok",
  instagram: "Instagram",
  facebook: "Facebook",
};

/**
 * - platform_api: numbers come from the platform's official API (real data).
 * - web_index: publicly indexed pages found through a web search index. No
 *   numbers are available and none are shown.
 */
export type TrendingDataSource = "platform_api" | "web_index";

/** A video or post as returned by a platform client. Nothing is invented: unknown values are null. */
export interface PlatformPost {
  platform: TrendingPlatform;
  id: string;
  url: string;
  title: string | null;
  text: string | null;
  author: string | null;
  authorHandle: string | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  metrics: Engagement;
  hashtags: string[];
  dataSource: TrendingDataSource;
}

export interface TrendingItem extends PlatformPost {
  /** Position in the platform's feed (1-based). */
  rank: number;
  /** views / hours since posting, only when both are known. */
  viewsPerHour: number | null;
}

export type TrendingFeedState = "success" | "empty" | "error" | "unconfigured";

export interface TrendingFeed {
  platform: TrendingPlatform;
  /** Region requested by the user. */
  region: string;
  /** Region actually used (e.g. TikTok has no Indian feed). */
  effectiveRegion: string | null;
  state: TrendingFeedState;
  dataSource: TrendingDataSource | null;
  /** Human-readable description of where the data comes from. */
  sourceLabel: string | null;
  /** Shown when state is error/unconfigured. Never contains secrets. */
  message: string | null;
  notes: string[];
  items: TrendingItem[];
  /** Most common hashtags across the feed, with counts. */
  topHashtags: { tag: string; count: number }[];
  /** Official place to explore further, when one exists. */
  externalLinks: { label: string; url: string }[];
  fetchedAt: string;
}
