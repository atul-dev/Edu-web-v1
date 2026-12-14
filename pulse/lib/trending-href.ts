import type { TrendingPlatform } from "@/lib/types/trending";

export function trendingHref(platform: TrendingPlatform, region?: string): string {
  const params = new URLSearchParams({ platform });
  if (region) params.set("region", region);
  return `/trending?${params.toString()}`;
}
