import { test, expect } from "@playwright/test";

const MAP_URL = "/en/map";

test.describe("Map page — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("Mapbox canvas renders", async ({ page }) => {
    await page.goto(MAP_URL);
    // Wait for Mapbox canvas to appear
    const canvas = page.locator("canvas.mapboxgl-canvas");
    await expect(canvas).toBeVisible({ timeout: 30000 });
  });

  test("article markers render", async ({ page }) => {
    await page.goto(MAP_URL);
    await page.locator("canvas.mapboxgl-canvas").waitFor({ state: "visible", timeout: 30000 });

    // Allow time for markers to load
    await page.waitForTimeout(3000);

    const markers = page.locator(".mapboxgl-marker");
    const count = await markers.count();
    expect(count).toBeGreaterThan(0);
  });

  test("map does not crash during pan/zoom", async ({ page }) => {
    await page.goto(MAP_URL);
    await page.locator("canvas.mapboxgl-canvas").waitFor({ state: "visible", timeout: 30000 });

    // Simulate pan/zoom via Mapbox GL JS API
    await page.evaluate(async () => {
      const map = (window as unknown as { map?: { easeTo: (opts: object) => void; once: (event: string, cb: () => void) => void } }).map;
      if (!map) return;
      await new Promise<void>((resolve) => {
        map.easeTo({ zoom: 8, duration: 1000 });
        map.once("moveend", () => resolve());
        setTimeout(resolve, 3000);
      });
    });

    const canvas = page.locator("canvas.mapboxgl-canvas");
    await expect(canvas).toBeVisible();
  });
});

test.describe("Map page — Mobile", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("Mapbox canvas renders", async ({ page }) => {
    await page.goto(MAP_URL);
    const canvas = page.locator("canvas.mapboxgl-canvas");
    await expect(canvas).toBeVisible({ timeout: 30000 });
  });

  test("article markers render", async ({ page }) => {
    await page.goto(MAP_URL);
    await page.locator("canvas.mapboxgl-canvas").waitFor({ state: "visible", timeout: 30000 });

    await page.waitForTimeout(3000);

    const markers = page.locator(".mapboxgl-marker");
    const count = await markers.count();
    expect(count).toBeGreaterThan(0);
  });
});
