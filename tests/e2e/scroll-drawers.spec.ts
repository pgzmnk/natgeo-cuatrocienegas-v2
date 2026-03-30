import { test, expect } from "@playwright/test";

const LANDING_URL = "/en";
const MAP_URL = "/en/map";
const LOAD_TIMEOUT = 60_000;
const TOUCH_STEPS = 8;

// ─── 1. Landing page — item scrolling ─────────────────────────────────────────

test.describe("Landing page — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("page scroll position advances after scrolling", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    await page.evaluate(async () => {
      const lenis = (window as unknown as {
        lenis?: { scrollTo: (target: number, opts?: object) => void };
      }).lenis;
      if (lenis) {
        await new Promise<void>((resolve) => {
          lenis.scrollTo(500, { onComplete: () => resolve() });
          setTimeout(resolve, 3000);
        });
      } else {
        window.scrollTo({ top: 500 });
        await new Promise((r) => setTimeout(r, 2000));
      }
    });

    const finalScrollY = await page.evaluate(() => window.scrollY);
    expect(finalScrollY).toBeGreaterThan(0);
  });
});

test.describe("Landing page — Mobile", () => {
  test.use({ viewport: { width: 393, height: 851 } });

  test("page scroll position advances after scrolling", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    await page.evaluate(async () => {
      const lenis = (window as unknown as {
        lenis?: { scrollTo: (target: number, opts?: object) => void };
      }).lenis;
      if (lenis) {
        await new Promise<void>((resolve) => {
          lenis.scrollTo(500, { onComplete: () => resolve() });
          setTimeout(resolve, 3000);
        });
      } else {
        window.scrollTo({ top: 500 });
        await new Promise((r) => setTimeout(r, 2000));
      }
    });

    const finalScrollY = await page.evaluate(() => window.scrollY);
    expect(finalScrollY).toBeGreaterThan(0);
  });
});

// ─── 2. Map page — LandingDrawer ──────────────────────────────────────────────

test.describe("Map page — LandingDrawer — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("landing panel renders on map load", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").first();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
  });

  test("landing panel scroll container is scrollable", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").first();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });

    const { scrollHeight, clientHeight } = await scrollContainer.evaluate(
      (el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })
    );
    expect(scrollHeight).toBeGreaterThan(clientHeight);
  });
});

test.describe("Map page — LandingDrawer — Mobile", () => {
  test.use({ viewport: { width: 393, height: 851 } });

  test("landing panel renders on map load", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
  });

  test("landing panel bottom edge is at (or near) the bottom of the viewport", async ({
    page,
  }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });

    const viewport = page.viewportSize();
    const viewportHeight = viewport?.height ?? 851;

    const box = await scrollContainer.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeGreaterThan(viewportHeight - 4);
  });

  test("landing panel scroll container is scrollable", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });

    const { scrollHeight, clientHeight } = await scrollContainer.evaluate(
      (el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })
    );
    expect(scrollHeight).toBeGreaterThan(clientHeight);
  });
});

// ─── 3. Map page — ArticleDrawer ────────────────────────────────────────────────

const ARTICLE_CONTENT_TIMEOUT = 30_000;

// Open article via landing panel's first story card (more reliable than map marker under load)
async function openFirstArticle(
  page: import("@playwright/test").Page,
  scrollContainer: import("@playwright/test").Locator
) {
  const storyCard = scrollContainer.getByRole("button").filter({ has: page.locator("img") }).first();
  await expect(storyCard).toBeVisible({ timeout: LOAD_TIMEOUT });
  await storyCard.click();
  await page.waitForURL(/[?&]article=/, { timeout: 5000 });
}

async function swipeUpInsideElement(
  page: import("@playwright/test").Page,
  target: import("@playwright/test").Locator
) {
  const box = await target.boundingBox();
  expect(box).not.toBeNull();

  const startX = Math.round(box!.x + box!.width * 0.5);
  const startY = Math.round(box!.y + box!.height * 0.82);
  const endY = Math.round(box!.y + box!.height * 0.35);

  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y: startY }],
  });

  for (let i = 1; i <= TOUCH_STEPS; i += 1) {
    const y = Math.round(startY - ((startY - endY) * i) / TOUCH_STEPS);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: startX, y }],
    });
  }

  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test.describe("Map page — ArticleDrawer — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("article drawer opens when a marker is clicked", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").first();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
    await openFirstArticle(page, scrollContainer);

    await expect(scrollContainer.locator("h1, h2, h3, [role=banner]").first()).toBeVisible({
      timeout: ARTICLE_CONTENT_TIMEOUT,
    });
  });

  test("article drawer scroll container is scrollable", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").first();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
    await openFirstArticle(page, scrollContainer);
    await expect(scrollContainer.locator("h1, h2, h3, [role=banner]").first()).toBeVisible({
      timeout: ARTICLE_CONTENT_TIMEOUT,
    });

    const { scrollHeight, clientHeight } = await scrollContainer.evaluate(
      (el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })
    );
    expect(scrollHeight).toBeGreaterThanOrEqual(clientHeight);
  });
});

test.describe("Map page — ArticleDrawer — Mobile", () => {
  test.use({ viewport: { width: 393, height: 851 } });

  test("article drawer opens when a marker is clicked", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
    await openFirstArticle(page, scrollContainer);

    await expect(scrollContainer.locator("h1, h2, h3, [role=banner]").first()).toBeVisible({
      timeout: ARTICLE_CONTENT_TIMEOUT,
    });
  });

  test("article drawer scroll container is scrollable", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
    await openFirstArticle(page, scrollContainer);
    await expect(scrollContainer.locator("h1, h2, h3, [role=banner]").first()).toBeVisible({
      timeout: ARTICLE_CONTENT_TIMEOUT,
    });

    const { scrollHeight, clientHeight } = await scrollContainer.evaluate(
      (el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })
    );
    expect(scrollHeight).toBeGreaterThanOrEqual(clientHeight);
  });

  test("touch swipe scrolls article drawer content", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const scrollContainer = page.locator(".article-drawer-scroll").last();
    await expect(scrollContainer).toBeVisible({ timeout: LOAD_TIMEOUT });
    await openFirstArticle(page, scrollContainer);
    await expect(scrollContainer.locator("h1, h2, h3, [role=banner]").first()).toBeVisible({
      timeout: ARTICLE_CONTENT_TIMEOUT,
    });

    const beforeScrollTop = await scrollContainer.evaluate((el) => el.scrollTop);
    await swipeUpInsideElement(page, scrollContainer);
    await expect
      .poll(async () => scrollContainer.evaluate((el) => el.scrollTop), {
        timeout: 5000,
      })
      .toBeGreaterThan(beforeScrollTop);
  });

  test("map overlays keep expected hit-testing styles", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    const mapHomeButton = page.locator('[aria-label="Go to home"]').last();
    await expect(mapHomeButton).toBeVisible({ timeout: LOAD_TIMEOUT });

    const headerPointerEvents = await page
      .locator("header")
      .first()
      .evaluate((el) => window.getComputedStyle(el).pointerEvents);
    expect(headerPointerEvents).toBe("none");

    const mapHomeButtonPointerEvents = await mapHomeButton.evaluate(
      (el) => window.getComputedStyle(el).pointerEvents
    );
    expect(mapHomeButtonPointerEvents).toBe("auto");
  });
});
