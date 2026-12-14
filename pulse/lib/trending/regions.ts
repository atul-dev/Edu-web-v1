/** Regions offered in the trending UI (ISO 3166-1 alpha-2). Shared with the client. */
export const TRENDING_REGIONS = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SG", name: "Singapore" },
  { code: "ID", name: "Indonesia" },
  { code: "PH", name: "Philippines" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
] as const;

export type TrendingRegion = (typeof TRENDING_REGIONS)[number]["code"];
export const DEFAULT_TRENDING_REGION: TrendingRegion = "IN";

export function isTrendingRegion(code: string): code is TrendingRegion {
  return TRENDING_REGIONS.some((r) => r.code === code);
}

export function regionName(code: string): string {
  return TRENDING_REGIONS.find((r) => r.code === code)?.name ?? code;
}

/** TikTok has been blocked in India since June 2020. */
export const TIKTOK_UNAVAILABLE_REGIONS = new Set<string>(["IN"]);
export const TIKTOK_FALLBACK_REGION: TrendingRegion = "US";
