import { expect, test } from "@playwright/test";
import { buildTrendingFeed, mockTrending } from "./fixtures";

test.describe("trending nav bar", () => {
  test("is shown on the homepage and links to each platform", async ({ page }) => {
    await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Trending now" });
    await expect(nav).toBeVisible();
    for (const name of ["YouTube", "TikTok", "Instagram", "Facebook"]) {
      await expect(nav.getByRole("link", { name })).toBeVisible();
    }
    await nav.getByRole("link", { name: "TikTok" }).click();
    await expect(page).toHaveURL(/\/trending\?platform=tiktok/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trending on TikTok");
  });
});

test.describe("trending page", () => {
  test("shows ranked items with real numbers, totals and views per hour", async ({ page }) => {
    const seen = await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/trending?platform=youtube&region=IN");
    await expect(page.getByTestId("trending-card")).toHaveCount(5);
    expect(seen[0]).toBe("?platform=youtube&region=IN");
    const first = page.getByTestId("trending-card").first();
    await expect(first).toContainText("youtube trending video 0");
    await expect(first.getByTestId("trending-metrics")).toContainText("Views5M");
    await expect(first.getByTestId("views-per-hour")).toContainText("833K views/hr");
    await expect(first.getByRole("link", { name: /Open on YouTube/ })).toHaveAttribute("target", "_blank");
    await expect(page.getByTestId("feed-totals")).toContainText("Total views");
    await expect(page.getByTestId("trending-link-youtube")).toHaveAttribute("aria-current", "page");
  });

  test("sorting reorders by the chosen metric", async ({ page }) => {
    await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/trending?platform=youtube&region=US");
    await expect(page.getByTestId("trending-card")).toHaveCount(5);
    await page.getByTestId("sort-select").selectOption("likes");
    await expect(page.getByTestId("trending-card").first()).toContainText("youtube trending video 2");
    await page.getByTestId("sort-select").selectOption("velocity");
    await expect(page.getByTestId("trending-card").first()).toContainText("youtube trending video 0");
  });

  test("region selector refetches and TikTok explains the India ban", async ({ page }) => {
    const seen = await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/trending?platform=tiktok&region=IN");
    await expect(page.getByTestId("feed-notes")).toContainText("blocked in India since June 2020");
    await expect(page.getByTestId("feed-source")).toContainText("United States");
    await page.getByTestId("region-select").selectOption("GB");
    await expect(page).toHaveURL(/region=GB/);
    await expect(page.getByTestId("feed-source")).toContainText("United Kingdom");
    expect(seen).toContain("?platform=tiktok&region=GB");
  });

  test("web-index feeds say numbers are unavailable instead of inventing them", async ({ page }) => {
    await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/trending?platform=facebook&region=IN");
    await expect(page.getByTestId("trending-card")).toHaveCount(5);
    await expect(page.getByTestId("no-metrics").first()).toHaveText("Numbers unavailable — found via web index.");
    await expect(page.getByTestId("trending-metrics")).toHaveCount(0);
    await expect(page.getByTestId("feed-totals")).toHaveCount(0);
    await expect(page.getByTestId("sort-select")).toHaveCount(0);
  });

  test("hashtags and cards link to a cross-platform search", async ({ page }) => {
    await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
    await page.goto("/trending?platform=tiktok&region=US");
    await expect(page.getByTestId("top-hashtags").getByRole("link", { name: /#dancechallenge/ })).toHaveAttribute("href", "/search?q=%23dancechallenge");
    await expect(page.getByTestId("trending-card").first().getByRole("link", { name: "Search across platforms" })).toHaveAttribute(
      "href",
      "/search?q=%23DanceChallenge",
    );
  });

  test("unconfigured and failing feeds are explained, with retry on errors", async ({ page }) => {
    let calls = 0;
    await mockTrending(page, (p, r) => {
      if (p === "youtube") return buildTrendingFeed(p, r, { state: "unconfigured", message: "YouTube trending needs YOUTUBE_API_KEY." });
      calls++;
      return calls === 1 ? { status: 500, error: "Could not load trends right now." } : buildTrendingFeed(p, r);
    });
    await page.goto("/trending?platform=youtube&region=IN");
    await expect(page.getByTestId("trending-unconfigured")).toContainText("YouTube trending needs YOUTUBE_API_KEY.");
    await page.getByTestId("trending-link-instagram").click();
    await expect(page.getByTestId("trending-error")).toContainText("Could not load trends right now.");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByTestId("trending-card")).toHaveCount(5);
  });

  for (const width of [360, 390, 768, 1024, 1440]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await mockTrending(page, (p, r) => buildTrendingFeed(p, r));
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/trending?platform=tiktok&region=US");
      await expect(page.getByTestId("trending-card")).toHaveCount(5);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("trending real API (no keys configured)", () => {
  test("reports that the feed is not set up rather than showing fake data", async ({ page }) => {
    await page.goto("/trending?platform=youtube&region=IN");
    await expect(page.getByTestId("trending-unconfigured")).toContainText("YOUTUBE_API_KEY");
    await expect(page.getByTestId("trending-card")).toHaveCount(0);
  });

  test("validates query parameters", async ({ request }) => {
    expect((await request.get("/api/trending?platform=myspace")).status()).toBe(400);
    const ok = await request.get("/api/trending?platform=facebook&region=US");
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toMatchObject({ state: "unconfigured", items: [] });
  });
});
