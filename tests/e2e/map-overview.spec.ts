import { test, expect } from "@playwright/test";

const LANDING_URL = "/en";
const MAP_URL = "/en/map";
const LOAD_TIMEOUT = 60_000;
const SCROLL_TIMEOUT = 10_000;

test.describe("MapOverview — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("map overview section is present in DOM", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });
    const mapOverview = page.locator('[data-slice-type="map_overview"]');
    await expect(mapOverview).toBeAttached({ timeout: LOAD_TIMEOUT });
  });

  test("map overview section becomes visible during scroll", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    // Scroll to the map overview section
    await page.evaluate(async () => {
      const el = document.querySelector('[data-slice-type="map_overview"]');
      if (!el) return;
      const target = (el as HTMLElement).getBoundingClientRect().top + window.scrollY;
      const lenis = (window as unknown as { lenis?: { scrollTo: (t: number, opts?: object) => void } }).lenis;
      if (lenis) {
        await new Promise<void>((resolve) => {
          lenis.scrollTo(target, { onComplete: () => resolve() });
          setTimeout(resolve, 5000);
        });
      } else {
        window.scrollTo({ top: target, behavior: "smooth" });
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    });

    const mapOverview = page.locator('[data-slice-type="map_overview"]');
    await expect(mapOverview).toBeVisible({ timeout: SCROLL_TIMEOUT });
  });

  test("explore button navigates to /en/map", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });

    // Scroll to map overview to reveal the button
    await page.evaluate(() => {
      const el = document.querySelector('[data-slice-type="map_overview"]');
      el?.scrollIntoView();
    });

    // Click the Explore button — uses router.push() for client-side navigation
    await Promise.all([
      page.waitForURL(`**${MAP_URL}`, { timeout: 15_000 }),
      page.locator('[data-slice-type="map_overview"]').getByRole("button", { name: "Explore the map" }).click(),
    ]);

    expect(page.url()).toContain(MAP_URL);
  });

  test("/en/map page loads without crash", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });
    await expect(page.locator("body")).toBeVisible();

    // Map canvas should render
    await expect(page.locator("canvas")).toBeAttached({ timeout: 30_000 });

    // Filter out known-acceptable Mapbox network errors
    const fatalErrors = consoleErrors.filter(
      (e) => !e.includes("mapbox") && !e.includes("tile") && !e.includes("network")
    );
    expect(fatalErrors).toHaveLength(0);
  });
});

test.describe("MapOverview — Mobile", () => {
  test.use({ viewport: { width: 393, height: 851 } });

  test("map overview section is present in DOM", async ({ page }) => {
    await page.goto(LANDING_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });
    const mapOverview = page.locator('[data-slice-type="map_overview"]');
    await expect(mapOverview).toBeAttached({ timeout: LOAD_TIMEOUT });
  });

  test("/en/map page loads without crash on mobile", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "load", timeout: LOAD_TIMEOUT });
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator("canvas")).toBeAttached({ timeout: 30_000 });
  });
});
