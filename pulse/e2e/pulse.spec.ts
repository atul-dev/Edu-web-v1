import { expect, test } from "@playwright/test";
import { buildResponse, mockSearch } from "./fixtures";

test.describe("homepage", () => {
  test("renders the search experience", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Pulse home" })).toBeVisible();
    await expect(page.getByText("See what the internet is talking about.")).toBeVisible();
    const input = page.getByRole("searchbox", { name: "Search a topic" });
    await expect(input).toHaveAttribute("placeholder", "Search anything happening right now...");
    await expect(input).toBeFocused();
    await expect(page.getByRole("navigation", { name: "Suggested topics" }).getByRole("link")).toHaveCount(6);
    await expect(page.getByTestId("theme-toggle")).toBeVisible();
  });

  test("validates empty input and supports the clear button", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /search/i }).last().click();
    await expect(page.getByRole("alert").filter({ hasText: "Enter a topic" })).toHaveText("Enter a topic to search.");
    const input = page.getByRole("searchbox", { name: "Search a topic" });
    await input.fill("Cricket");
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();
  });

  test("topic chips start a search", async ({ page }) => {
    await mockSearch(page, buildResponse({ topic: "Cricket" }));
    await page.goto("/");
    await page.getByRole("link", { name: "Cricket" }).click();
    await expect(page).toHaveURL(/\/search\?q=Cricket/);
  });
});

test.describe("searching", () => {
  test("Enter runs a search and shows summary, tabs and results", async ({ page }) => {
    await mockSearch(page, buildResponse());
    await page.goto("/");
    await page.getByRole("searchbox").fill("AI agents");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=AI\+agents/);

    const summary = page.getByTestId("trending-summary");
    await expect(summary.getByRole("heading", { name: "What's trending" })).toBeVisible();
    await expect(summary.getByRole("listitem")).toHaveCount(3);
    await expect(summary).toContainText("3 of 3 sources searched successfully");
    await expect(summary).toContainText("Completed in 4.2s");

    await expect(page.getByTestId("result-card")).toHaveCount(9);
    await expect(page.getByTestId("tab-all")).toContainText("All(9)");
    await expect(page.getByTestId("tab-x")).toContainText("(3)");
    await expect(page.getByTestId("tab-instagram")).toContainText("(2)");
    await expect(page.getByTestId("tab-web")).toContainText("(4)");

    const firstX = page.locator('[data-source="x"]').first();
    await expect(firstX).toContainText("AI summary for x result 0.");
    await expect(firstX).toContainText("1h ago");
    await expect(firstX).toContainText("1.2K");
    await expect(page.locator('[data-source="instagram"]').first()).toContainText("Date unavailable");
  });

  test("external links open the original content safely in a new tab", async ({ page }) => {
    await mockSearch(page, buildResponse());
    await page.goto("/search?q=AI+agents");
    const link = page.getByTestId("result-card").first().getByRole("link");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("rel", /noreferrer/);
    await expect(link).toHaveAttribute("href", /^https:\/\/x\.com\/user0\/status\//);
  });

  test("shows skeletons and a status line while loading", async ({ page }) => {
    await mockSearch(page, buildResponse(), { delayMs: 1_500 });
    await page.goto("/search?q=AI+agents");
    await expect(page.getByTestId("search-status")).toContainText("Understanding your topic...");
    await expect(page.getByTestId("skeleton-card").first()).toBeVisible();
    await expect(page.getByTestId("result-card")).toHaveCount(9);
    await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  });

  test("tabs filter without another request and support arrow keys", async ({ page }) => {
    const seen = await mockSearch(page, buildResponse());
    await page.goto("/search?q=AI+agents");
    await expect(page.getByTestId("result-card")).toHaveCount(9);

    await page.getByTestId("tab-x").click();
    await expect(page.getByTestId("result-card")).toHaveCount(3);
    await expect(page.locator('[data-testid="result-card"]:not([data-source="x"])')).toHaveCount(0);
    await expect(page.getByTestId("tab-x")).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("tab-instagram")).toBeFocused();
    await expect(page.getByTestId("result-card")).toHaveCount(2);
    await expect(page.getByTestId("results-panel")).toContainText(/Found via web index/);

    // TikTok, YouTube and Facebook are unconfigured in this fixture.
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("tab-tiktok")).toBeFocused();
    await expect(page.getByTestId("source-unavailable")).toContainText("TikTok is unavailable for this search.");
    await page.keyboard.press("End");
    await expect(page.getByTestId("tab-web")).toBeFocused();
    await expect(page.getByTestId("result-card")).toHaveCount(4);
    await page.keyboard.press("Home");
    await expect(page.getByTestId("result-card")).toHaveCount(9);
    expect(seen).toEqual(["/api/search"]);
  });

  test("empty results show guidance", async ({ page }) => {
    await mockSearch(page, buildResponse({ topic: "zzqx obscure", x: 0, instagram: 0, web: 0 }));
    await page.goto("/search?q=zzqx+obscure");
    const empty = page.getByTestId("empty-state");
    await expect(empty).toContainText("No meaningful discussions found for this topic.");
    await expect(empty.getByRole("link", { name: "zzqx" })).toBeVisible();
    await expect(empty.getByRole("link", { name: "Try another topic" })).toHaveAttribute("href", "/");
    await expect(empty.getByRole("link", { name: "Search the past 7 days" })).toHaveAttribute("href", /window=7d/);
    await expect(page.getByTestId("trending-summary")).toContainText("not enough recent, relevant discussion");
  });

  test("partial failure keeps other sources and offers a retry", async ({ page }) => {
    const seen = await mockSearch(page, (path) =>
      path.endsWith("/refresh") ? buildResponse() : buildResponse({ instagramState: "error", message: "Instagram discovery (Tavily) is temporarily unavailable." }),
    );
    await page.goto("/search?q=AI+agents");
    const notices = page.getByTestId("provider-notices");
    await expect(notices).toContainText("Instagram unavailable:");
    await expect(notices).toContainText("temporarily unavailable");
    await expect(page.getByTestId("result-card")).toHaveCount(7);
    await expect(page.getByTestId("tab-instagram")).toContainText("unavailable");

    await page.getByTestId("tab-instagram").click();
    await expect(page.getByTestId("source-unavailable")).toContainText("Instagram is unavailable for this search.");

    await notices.getByRole("button", { name: "Retry" }).click();
    // The failure notice and its Retry button go away; unconfigured sources are still listed.
    await expect(notices).not.toContainText("Instagram unavailable:");
    await expect(notices.getByRole("button", { name: "Retry" })).toHaveCount(0);
    await expect(page.getByTestId("tab-instagram")).toContainText("(2)");
    expect(seen).toEqual(["/api/search", "/api/search/refresh"]);
  });

  test("surfaces server errors with a retry", async ({ page }) => {
    await page.route(/\/api\/search$/, (route) => route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Too many searches. Please wait a moment and try again." }) }));
    await page.goto("/search?q=AI+agents");
    await expect(page.getByTestId("search-error")).toContainText("Too many searches");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("dark mode", () => {
  test("respects the system preference initially", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await context.close();
  });

  test("manual toggle persists across reloads", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(18, 18, 17)");
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });
});

test.describe("responsive layout", () => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await mockSearch(page, buildResponse());
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", "/search?q=AI+agents"]) {
        await page.goto(path);
        if (path !== "/") await expect(page.getByTestId("result-card")).toHaveCount(9);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
      // Tabs stay usable: every tab is reachable and the search input fits.
      const box = await page.getByRole("searchbox").boundingBox();
      expect(box!.width).toBeGreaterThan(120);
      await page.getByTestId("tab-web").scrollIntoViewIfNeeded();
      await page.getByTestId("tab-web").click();
      await expect(page.getByTestId("result-card")).toHaveCount(4);
    });
  }
});

test.describe("real API (no keys configured)", () => {
  test("reports unconfigured sources honestly instead of showing fake data", async ({ page }) => {
    await page.goto("/search?q=Gaming");
    await expect(page.getByTestId("no-providers")).toContainText("No search sources are configured on this server.");
    await expect(page.getByTestId("provider-notices")).toContainText("X search is not configured (XAI_API_KEY is missing).");
    await expect(page.getByTestId("provider-notices")).toContainText("AI topic expansion is not configured");
    await expect(page.getByTestId("result-card")).toHaveCount(0);
    await expect(page.getByTestId("tab-x")).toContainText("unavailable");
  });

  test("health endpoint exposes configuration flags only", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBe(true);
    const json = await res.json();
    expect(json).toMatchObject({ status: "ok", providers: { x: { configured: false } }, ai: { provider: null } });
  });
});
