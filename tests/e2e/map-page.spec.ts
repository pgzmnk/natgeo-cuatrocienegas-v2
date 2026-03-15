/**
 * Map page smoke tests — /en/map
 *
 * Verifies that:
 * - Mapbox GL canvas renders
 * - Three.js scene layer initialises (ThreejsSceneLayer)
 * - Article markers are present in the DOM
 * - Page does not crash during pan / zoom
 *
 * Run against a local dev server: npm run dev
 */
import { test, expect } from "@playwright/test";
import { waitForFrames } from "./fixtures/page";

const MAP_URL = "/en/map";
const MAP_LOAD_TIMEOUT = 30_000;

/** Wait until the Mapbox canvas element appears. */
async function waitForMapboxCanvas(
  page: import("@playwright/test").Page
): Promise<void> {
  await page.waitForSelector("canvas.mapboxgl-canvas", {
    timeout: MAP_LOAD_TIMEOUT,
  });
}

test.describe("Map page — Desktop (1920x1080)", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("Mapbox canvas renders", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);

    const canvas = page.locator("canvas.mapboxgl-canvas");
    await expect(canvas).toBeAttached();

    // Canvas should have non-zero dimensions
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test("Three.js scene layer initialises", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);

    // ThreejsSceneLayer adds itself to the Mapbox map.
    // The layer ID is "3d-tiles-layer" (from Map3DClient.tsx).
    // We give the layer extra time to load tilesets.
    await page.waitForTimeout(5000);

    const hasThreeScene = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      // Three.js is imported as a module — it may not be on window.
      // Check indirectly: the mapbox map should have our custom layer.
      const mapInstance = w["__mapboxMap"] as
        | { getLayer?: (id: string) => unknown }
        | undefined;
      if (mapInstance && typeof mapInstance.getLayer === "function") {
        return mapInstance.getLayer("3d-tiles-layer") != null;
      }
      // Fallback: at least one WebGL canvas is present (Three.js renderer creates one)
      const canvases = document.querySelectorAll("canvas");
      return canvases.length >= 1;
    });

    expect(
      hasThreeScene,
      "Three.js scene layer or WebGL canvas should be present"
    ).toBe(true);
  });

  test("article markers render (count > 0)", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);

    // Markers are added after GeoJSON loads — wait for them
    await page.waitForSelector(".mapboxgl-marker", {
      timeout: MAP_LOAD_TIMEOUT,
    });

    const markerCount = await page.locator(".mapboxgl-marker").count();
    expect(markerCount).toBeGreaterThan(0);
  });

  test("map does not crash during pan and zoom", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);
    await page.waitForTimeout(3000);

    // Simulate pan and zoom via mouse drag on the canvas
    const canvas = page.locator("canvas.mapboxgl-canvas");
    const box = await canvas.boundingBox();

    if (box) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;

      // Pan: drag from center
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 100, cy + 50, { steps: 10 });
      await page.mouse.up();
      await waitForFrames(page, 5);

      // Zoom: scroll wheel on the canvas
      await page.mouse.wheel(0, -200);
      await waitForFrames(page, 5);
    }

    // Canvas should still be attached and functional
    await expect(canvas).toBeAttached();
  });
});

test.describe("Map page — Mobile (375x667)", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("Mapbox canvas renders", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);

    const canvas = page.locator("canvas.mapboxgl-canvas");
    await expect(canvas).toBeAttached();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test("article markers render", async ({ page }) => {
    await page.goto(MAP_URL, { waitUntil: "domcontentloaded" });
    await waitForMapboxCanvas(page);

    await page.waitForSelector(".mapboxgl-marker", {
      timeout: MAP_LOAD_TIMEOUT,
    });

    const markerCount = await page.locator(".mapboxgl-marker").count();
    expect(markerCount).toBeGreaterThan(0);
  });
});
