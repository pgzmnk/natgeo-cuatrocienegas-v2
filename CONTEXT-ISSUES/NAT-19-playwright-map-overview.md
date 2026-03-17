# CONTEXT-NAT-19 — Playwright tests: Map & Overview section on landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-19 only. Do not touch anything outside this scope.

---

## What to build

A new Playwright test file `tests/e2e/map-overview.spec.ts` that verifies the `MapOverview` slice (added in NAT-7) renders correctly and the CTA navigates to the map.

---

## Existing test infrastructure

### Files

```
tests/
├── e2e/
│   ├── landing-page.spec.ts   # smoke tests — all sections render, scroll doesn't crash
│   ├── map-page.spec.ts       # map page — Mapbox canvas, markers
│   └── fixtures/
│       └── page.ts            # desktopPage / mobilePage fixture
playwright.config.ts
```

### Config (`playwright.config.ts`)
- `testDir: "./tests/e2e"`
- `baseURL: "http://localhost:3000"`
- `timeout: 90_000` (global)
- `webServer`: starts `npm run dev` automatically
- Projects: `chromium-desktop` (1920×1080) and `chromium-mobile` (393×851, Pixel 5)
- CI: retries=2, workers=1

### Patterns from existing tests

**`landing-page.spec.ts`:**
```ts
const LOAD_TIMEOUT = 60_000;

test("all sections render", async ({ page }) => {
  await page.goto("/en", { waitUntil: "load", timeout: LOAD_TIMEOUT });
  const sections = page.locator("[data-slice-type]");
  await expect(sections.first()).toBeVisible({ timeout: LOAD_TIMEOUT });
  expect(await sections.count()).toBeGreaterThan(0);
});

// Scroll via Lenis if available, fall back to native
await page.evaluate(async () => {
  const lenis = window.lenis;
  if (lenis) {
    await new Promise<void>((resolve) => {
      lenis.scrollTo(document.body.scrollHeight, { onComplete: () => resolve() });
      setTimeout(resolve, 5000);
    });
  } else {
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
});
```

**Fixture (`fixtures/page.ts`):**
- Provides `desktopPage` (1920×1080) and `mobilePage` (375×667) via `base.extend()`
- Not used in existing specs; tests use `test.use({ viewport: ... })` inline instead

---

## MapOverview DOM structure

**Prismic automatically adds `data-slice-type="map_overview"`** to the outer `<section>` wrapper of every slice — no custom test ID needed.

The MapOverview slice (`slices/MapOverview/index.tsx`) renders:
- Outer `<section data-slice-type="map_overview" ...>`
- Left panel: Mapbox flat map (div with `id` set to `mapContainer`)
- Right panel: heading, body text, two action buttons
  - **Explore** button: navigates to `/${locale}/map` (or `/${locale}/mapa` after NAT-28 fix)
  - **History** button: scrolls past the section

**No `data-testid` attributes exist anywhere in the codebase** — use `data-slice-type` and semantic selectors.

---

## Test file: `tests/e2e/map-overview.spec.ts`

```ts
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

    // Click the explore/map button (contains 'map' icon or navigates to /map)
    // The Explore button uses router.push — intercept navigation
    const [response] = await Promise.all([
      page.waitForURL(`**${MAP_URL}`, { timeout: 15_000 }),
      page.locator('[data-slice-type="map_overview"] button').first().click(),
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
```

---

## Notes on Explore button click test

The MapOverview slice uses `router.push()` (Next.js App Router). Playwright intercepts client-side navigation via `page.waitForURL`. The `locator('[data-slice-type="map_overview"] button').first()` targets the first button in the section — verify in browser dev tools that the Explore button is the first `<button>` in the section. If not, use a more specific selector.

If the Explore button is a `<button>` with an icon inside, try:
```ts
page.locator('[data-slice-type="map_overview"]').getByRole('button').first()
```

---

## Running tests

```bash
npm run dev  # in one terminal
npx playwright test tests/e2e/map-overview.spec.ts  # in another
npx playwright test tests/e2e/map-overview.spec.ts --headed  # to see browser
```

---

## What NOT to touch

- `tests/e2e/landing-page.spec.ts` — must still pass after adding this file
- `playwright.config.ts` — do not change
- Any slice or component files
- `animations/SmoothScrolling.tsx`

---

## Done looks like

- [ ] `tests/e2e/map-overview.spec.ts` exists and runs without errors
- [ ] Desktop: map overview section is in the DOM on `/en`
- [ ] Desktop: map overview section is visible after scrolling to it
- [ ] Desktop: Explore button navigates to `/en/map`
- [ ] Desktop: `/en/map` loads and `<canvas>` renders (Mapbox)
- [ ] Mobile: map overview section is in the DOM on `/en`
- [ ] Mobile: `/en/map` loads and `<canvas>` renders
- [ ] `tests/e2e/landing-page.spec.ts` still passes (no regression)
- [ ] `npx playwright test` passes for all 4 test projects
