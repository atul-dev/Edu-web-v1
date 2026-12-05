// End-to-end tests: a real browser using the production build like a visitor would.
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const isMobile = (testInfo) => testInfo.project.name !== 'desktop-chrome';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Page basics', () => {
  test('has the right title, description and language', async ({ page }) => {
    await expect(page).toHaveTitle('Computer & Digital Marketing Courses in Dehradun | Digitrum');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Digitrum/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('never shows the old EduCrum name or any prices', async ({ page }) => {
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/educrum/i);
    expect(text).not.toMatch(/₹/);
  });

  test('serves every image from the site itself (no hotlinked photos)', async ({ page }) => {
    const external = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (r.resourceType() === 'image' && url.origin !== new URL(page.url()).origin && !/google|gstatic/.test(url.host)) {
        external.push(r.url());
      }
    });
    await page.reload();
    await page.locator('#courses').scrollIntoViewIfNeeded();
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(external).toEqual([]);
  });

  test('loads without JavaScript errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      // Ignore noise from the third-party Google Maps iframe
      if (m.type() === 'error' && !/google|gstatic/.test(m.location().url)) errors.push(m.text());
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });

  test('has no broken same-site requests', async ({ page }) => {
    const failed = [];
    page.on('response', (r) => {
      if (r.url().startsWith('http://localhost') && r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    });
    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(failed).toEqual([]);
  });
});

test.describe('Hero', () => {
  test('shows the logo, headline and actions in the first screen', async ({ page }) => {
    const logo = page.getByRole('link', { name: 'Digitrum Computer & Digital Marketing Academy' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveText('DDigitrum.');
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Enquire / Join now' })).toBeInViewport();
  });

  test('photo fills the hero with no blank gap (mobile layout bug regression)', async ({ page }) => {
    const hero = await page.locator('#home').boundingBox();
    const img = await page.getByAltText(/Students learning together/).boundingBox();
    // Image must cover the whole hero, not sit at the top at its natural height
    expect(img.y).toBeCloseTo(hero.y, 0);
    expect(img.height).toBeGreaterThanOrEqual(hero.height - 1);
    expect(img.width).toBeGreaterThanOrEqual(hero.width - 1);
  });

  test('hero image actually loads', async ({ page }) => {
    const img = page.getByAltText(/Students learning together/);
    await expect(img).toHaveClass(/opacity-100/, { timeout: 15_000 });
    expect(await img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  });

  test('top-right Enquire button and logo are really clickable (not covered)', async ({ page }) => {
    for (const el of [
      page.getByRole('button', { name: 'Enquire', exact: true }),
      page.getByRole('link', { name: 'Digitrum Computer & Digital Marketing Academy' }),
    ]) {
      const box = await el.boundingBox();
      const topmost = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('a,button')?.textContent,
        [box.x + box.width / 2, box.y + box.height / 2]
      );
      expect(topmost).toBe(await el.textContent());
    }
    await page.getByRole('button', { name: 'Enquire', exact: true }).click({ timeout: 5000 });
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('"See courses" jumps to the courses section', async ({ page }) => {
    await page.getByRole('link', { name: /see courses/i }).click();
    await expect(page).toHaveURL(/#courses$/);
    await expect(page.getByRole('heading', { name: 'What we teach' })).toBeInViewport();
  });
});

test.describe('Courses', () => {
  test('filters by category', async ({ page }) => {
    const cards = page.locator('#courses article');
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Programming', exact: true }).click();
    const programming = await cards.count();
    expect(programming).toBe(3);
    expect(programming).toBeLessThan(total);
    await expect(page.getByText(`Showing ${programming} of ${total} courses`)).toBeVisible();

    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(cards).toHaveCount(total);
  });

  test('all course images load (none fall back to the emoji tile)', async ({ page }) => {
    const imgs = page.locator('#courses article img');
    const n = await imgs.count();
    for (let i = 0; i < n; i++) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      await expect(img).toHaveClass(/opacity-100/, { timeout: 15_000 });
    }
  });

  test('"Join now" buttons line up across a row', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'single-column on phones');
    const buttons = page.locator('#courses article').getByRole('button', { name: 'Join now' });
    const tops = await Promise.all([0, 1, 2].map(async (i) => (await buttons.nth(i).boundingBox()).y));
    expect(new Set(tops.map(Math.round)).size).toBe(1);
  });
});

test.describe('Course details', () => {
  test('tapping a card opens its details, which scroll and lead to enquiry', async ({ page }) => {
    const card = page.locator('#courses article').nth(2);
    const title = await card.getByRole('heading').innerText();
    await card.click({ position: { x: 30, y: 30 } }); // on the photo, not the title

    const sheet = page.getByRole('dialog', { name: `${title} course details` });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('heading', { name: "What you'll learn" })).toBeAttached();

    // Long syllabus scrolls inside the sheet; the enquire button stays on screen
    const enquire = sheet.getByRole('button', { name: 'Enquire about this course' });
    await sheet.getByRole('heading', { name: 'After this course' }).scrollIntoViewIfNeeded();
    await expect(sheet.getByRole('heading', { name: 'After this course' })).toBeInViewport();
    await expect(enquire).toBeInViewport();

    await enquire.click();
    const contact = page.getByRole('dialog', { name: 'Contact options' });
    await expect(contact).toContainText(`Enquiring about ${title}`);
    await expect(sheet).toBeHidden();
  });

  test('"Join now" still goes straight to enquiry, not details', async ({ page }) => {
    await page.locator('#courses article').first().getByRole('button', { name: 'Join now' }).click();
    await expect(page.getByRole('dialog', { name: 'Contact options' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: /course details/ })).toHaveCount(0);
  });
});

test.describe('Contact sheet', () => {
  test('"Join now" opens WhatsApp prefilled with the course', async ({ page }) => {
    const card = page.locator('#courses article').first();
    const title = await card.getByRole('heading').innerText();
    await card.getByRole('button', { name: 'Join now' }).click();

    const dialog = page.getByRole('dialog', { name: 'Contact options' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(`Enquiring about ${title}`);

    const href = await dialog.getByRole('link', { name: /whatsapp/i }).getAttribute('href');
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(new URL(href).searchParams.get('text')).toContain(`"${title}"`);
  });

  test('closes with Escape, the X button and by tapping outside', async ({ page }) => {
    const dialog = page.getByRole('dialog');
    const open = () => page.getByRole('button', { name: 'Enquire', exact: true }).click();

    await open();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await open();
    await page.getByRole('button', { name: 'Close contact sheet' }).click();
    await expect(dialog).toBeHidden();

    await open();
    await page.mouse.click(10, 10); // backdrop, above the sheet
    await expect(dialog).toBeHidden();
  });

  test('page cannot scroll behind the open sheet', async ({ page }) => {
    await page.getByRole('button', { name: 'Enquire', exact: true }).click();
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  });

  test('call link uses the tel: scheme', async ({ page }) => {
    await page.getByRole('button', { name: 'Enquire', exact: true }).click();
    await expect(page.getByRole('link', { name: /call us/i })).toHaveAttribute('href', /^tel:\+\d+$/);
  });
});

test.describe('Bottom navigation', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!isMobile(testInfo), 'phones only: desktop uses the top bar');
  });

  test('scrolls to sections and highlights the current one', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav).toBeVisible();

    await nav.getByRole('button', { name: 'About' }).click();
    await expect(page.getByRole('heading', { name: 'A calm place to learn' })).toBeInViewport();
    await expect(nav.getByRole('button', { name: 'About' })).toHaveAttribute('aria-current', 'page');

    await nav.getByRole('button', { name: 'Home' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
    await expect(nav.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });

  test('does not cover the footer content at the bottom of the page', async ({ page }) => {
    // instant: the site uses smooth scrolling, which would still be mid-animation
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
    );
    const nav = await page.getByRole('navigation', { name: 'Primary' }).boundingBox();
    const copyright = await page.getByText(/All rights reserved/).boundingBox();
    expect(copyright.y + copyright.height).toBeLessThanOrEqual(nav.y);
  });
});

test.describe('Desktop top bar', () => {
  test('is shown instead of the bottom bar on desktop, and hidden on phones', async ({ page }, testInfo) => {
    const top = page.getByRole('navigation', { name: 'Main' });
    const bottom = page.getByRole('navigation', { name: 'Primary' });
    if (isMobile(testInfo)) {
      await expect(top).toBeHidden();
      await expect(bottom).toBeVisible();
    } else {
      await expect(top).toBeVisible();
      await expect(bottom).toBeHidden();
    }
  });

  test.describe('on desktop', () => {
    test.beforeEach(({}, testInfo) => {
      test.skip(isMobile(testInfo), 'desktop only');
    });

    test('links jump to sections without the heading hiding under the bar', async ({ page }) => {
      const nav = page.getByRole('navigation', { name: 'Main' });
      await nav.getByRole('link', { name: 'About' }).click();
      const heading = page.getByRole('heading', { name: 'A calm place to learn' });
      await expect(heading).toBeInViewport();
      await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');

      await page.waitForTimeout(800); // let smooth scrolling finish
      const bar = await page.locator('header').boundingBox();
      const title = await heading.boundingBox();
      expect(title.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    });

    test('the Courses menu lists every course and opens its details', async ({ page }) => {
      const nav = page.getByRole('navigation', { name: 'Main' });
      const cards = await page.locator('#courses article').count();
      await nav.getByRole('link', { name: 'Courses' }).hover();
      const items = nav.getByRole('listitem');
      await expect(items).toHaveCount(cards);

      const title = await items.nth(1).locator('.font-bold').innerText();
      await items.nth(1).getByRole('button').click();
      await expect(page.getByRole('dialog', { name: `${title} course details` })).toBeVisible();
    });

    test('details open as a centred window, not a bottom sheet', async ({ page }) => {
      await page.locator('#courses article').first().getByRole('button', { name: 'Join now' }).click();
      const dialog = page.getByRole('dialog', { name: 'Contact options' });
      await page.waitForTimeout(400);
      const panel = await dialog.locator('.pointer-events-auto').boundingBox();
      const vp = page.viewportSize();
      expect(Math.abs(panel.x + panel.width / 2 - vp.width / 2)).toBeLessThan(2);
      expect(panel.y + panel.height).toBeLessThan(vp.height - 10);
    });

    test('calling is one click from the top bar', async ({ page }) => {
      await expect(
        page.getByRole('banner').getByRole('link', { name: '+91 87440 75807' })
      ).toHaveAttribute('href', /^tel:\+\d+$/);
    });
  });
});

test.describe('Location', () => {
  test('shows the map and correct Google Maps links', async ({ page }) => {
    const about = page.locator('#about');
    await about.scrollIntoViewIfNeeded();
    await expect(about.locator('iframe[title^="Map showing"]')).toHaveAttribute('src', /output=embed/);
    await expect(about.getByRole('link', { name: /get directions/i })).toHaveAttribute(
      'href',
      /google\.com\/maps\/dir\/\?api=1&destination=30\.26/
    );
    await expect(about.getByRole('link', { name: /open in maps/i })).toHaveAttribute(
      'href',
      /maps\.app\.goo\.gl/
    );
  });
});

test.describe('Responsive layout', () => {
  for (const width of [320, 360, 390, 440, 768, 1280]) {
    test(`no sideways scrolling at ${width}px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.reload();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('buttons are big enough to tap on phones (≥ 44px)', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'touch only');
    const small = await page.$$eval('button, .tap-target', (els) =>
      els
        .filter((el) => el.offsetParent !== null)
        // Course-title buttons stretch over the whole card (::after), so the card is the tap area
        .filter((el) => !el.hasAttribute('data-card-link'))
        .map((el) => ({ label: el.getAttribute('aria-label') || el.textContent.trim(), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 44 || r.width < 44)
        .map(({ label, r }) => `${label} (${Math.round(r.width)}x${Math.round(r.height)})`)
    );
    expect(small).toEqual([]);
  });
});

test.describe('Accessibility', () => {
  test('no serious or critical issues on the page', async ({ page }) => {
    const results = await new AxeBuilder({ page }).exclude('iframe').analyze();
    const serious = results.violations
      .filter((v) => ['serious', 'critical'].includes(v.impact))
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length}x) → ${v.nodes[0].target}`);
    expect(serious).toEqual([]);
  });

  test('no serious or critical issues with the contact sheet open', async ({ page }) => {
    await page.getByRole('button', { name: 'Enquire', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(400); // slide-in animation
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    const serious = results.violations
      .filter((v) => ['serious', 'critical'].includes(v.impact))
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length}x)`);
    expect(serious).toEqual([]);
  });

  test('every external link opens safely in a new tab', async ({ page }) => {
    const unsafe = await page.$$eval('a[href^="http"]', (as) =>
      as
        .filter((a) => a.target !== '_blank' || !/noreferrer|noopener/.test(a.rel))
        .map((a) => a.href)
    );
    expect(unsafe).toEqual([]);
  });

  test('all images have alt text', async ({ page }) => {
    const missing = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.hasAttribute('alt')).map((i) => i.src));
    expect(missing).toEqual([]);
  });
});
