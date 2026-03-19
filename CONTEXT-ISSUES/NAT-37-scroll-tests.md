# CONTEXT-NAT-37 — Scroll tests + mobile LandingDrawer bug fix

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-37 only. Do not touch anything outside this scope.

---

## What to build

1. **Fix a known mobile bug first:** LandingDrawer on mobile doesn't scroll and doesn't fully cover the bottom of the screen.
2. **Write Playwright tests** verifying scroll behaviour for:
   - Landing page (`/en`) — page items are scrollable
   - Map page (`/en/map`) — LandingDrawer opens and scrolls
   - Map page (`/en/map`) — ArticleDrawer opens and scrolls
   - Both mobile and desktop viewports throughout

---

## Terminology clarification

The Linear issue calls this component "LandingDrawer". In the codebase it does not exist as a separate file. What the issue calls "LandingDrawer" is:

> `ArticleDrawer` (`components/map/ArticleDrawer.tsx`) when rendering with `maxState='inset'` and no article selected, and `LandingPanelContent` passed as `children`.

In `Map3DClient.tsx` (lines 1556–1573):
```tsx
<ArticleDrawer
  slug={articleSlug}                        // null → landing panel mode
  lang={lang}
  onClose={articleSlug ? closeDrawer : () => setLandingPanelOpen(false)}
  onBack={backToLanding}
  onSizeChange={setDrawerSize}
  maxState={articleSlug ? undefined : 'inset'}   // capped at inset when showing landing
>
  {!articleSlug && landingPanelOpen ? (
    <LandingPanelContent ... />
  ) : null}
</ArticleDrawer>
```

So when the user opens the map and sees the landing drawer, they are seeing `ArticleDrawer` in landing-panel mode. The scroll container for this content is the same scroll container used inside `ArticleDrawer`.

---

## Component map

| Component | Path | Role |
|---|---|---|
| `ArticleDrawer` | `components/map/ArticleDrawer.tsx` | Container drawer — both landing-panel and article modes. Has desktop (right panel) + mobile (bottom sheet) layout trees. |
| `LandingPanel` / `LandingPanelContent` | `components/map/LandingPanel.tsx` | Rendered as children inside ArticleDrawer in landing-panel mode. Hero + weather + facts + articles. |
| `LandingPanelArticles` | `components/map/LandingPanelArticles.tsx` | Horizontal scrollable article card carousel inside LandingPanel. |
| `ArticleDrawerContent` | `components/map/ArticleDrawerContent.tsx` | Renders article content (Prismic + Webflow HTML) inside ArticleDrawer. |
| `Map3DClient` | `components/map/Map3DClient.tsx` | Orchestrator. Manages `articleSlug` + `landingPanelOpen` state, passes both down to ArticleDrawer. |
| `DrawerContext` | `components/map/DrawerContext.tsx` | Context that provides `setDragDisabled` — used by share button to disable drag when pointer hovers interactive elements. |

### Mobile-specific scroll infrastructure in Map3DClient (lines 1059–1088)

- Sets `--vh` CSS variable for true mobile viewport height (avoids iOS 100vh bug)
- Locks `body` scroll on mobile (prevents map background from scrolling)
- Allows scrolling only inside `.article-drawer-scroll` elements via a `touchmove` event handler

**Critical:** The class `.article-drawer-scroll` is what Map3DClient uses to whitelist scroll. Both scroll containers inside ArticleDrawer (desktop and mobile) must carry this class for native scroll to work on mobile.

### ArticleDrawer layout dimensions

| | Desktop | Mobile |
|---|---|---|
| Inset (default) | 33vw width, right-anchored | 40vh height, bottom-anchored |
| Full (expanded) | 80vw width | 70vh height |
| Animation | Spring (stiffness 300, damping 30) | Same, plus drag gesture |

---

## Bug to fix first — Mobile LandingDrawer

### Symptoms
- Drawer content does not scroll when it overflows
- Drawer does not fully cover the bottom of the screen (appears to float above the map)

### Where to look

**1. `components/map/ArticleDrawer.tsx` — mobile layout (around lines 385–437)**

The mobile bottom sheet is a `motion.div` fixed to the bottom. Check:
- The outer container's `bottom` positioning — it should be `0` (or `env(safe-area-inset-bottom)` adjusted), not a computed value that creates a gap
- The scroll container inside: it must have `overflow-y: auto` (or `scroll`), a defined height (e.g. `height: 100%` relative to the sheet), and the class `article-drawer-scroll`
- Whether `touchAction: 'pan-y'` is set on the scroll container to allow native touch scroll

**2. `components/map/LandingPanel.tsx` — outer scroll wrapper (around lines 45–54)**

The LandingPanel content renders inside ArticleDrawer's `children`. Its own outer container has `overscrollBehavior: 'contain'`. Check that it doesn't set a fixed height that breaks the parent's scroll model.

**3. `Map3DClient.tsx` — touch scroll whitelist (around lines 1079–1088)**

The `touchmove` handler allows scroll only if the target or any ancestor has class `article-drawer-scroll`. If the scroll container is missing this class, touch scroll is blocked. Verify the scroll container has this class.

### The "doesn't cover the bottom" issue

The mobile drawer is `position: fixed; bottom: 0`. The "floating above map" appearance likely means the drawer's outer `motion.div` has a `bottom` value that isn't `0`, or `env(safe-area-inset-bottom)` is being subtracted from the wrong element. The glass panel should extend to the physical bottom edge of the screen, with content inset by safe area padding — not the panel itself stopping short.

---

## Existing test infrastructure

```
tests/
├── e2e/
│   ├── fixtures/
│   │   └── page.ts              # desktopPage / mobilePage fixtures (not yet used in specs)
│   ├── landing-page.spec.ts     # home page smoke tests
│   ├── map-page.spec.ts         # map canvas, markers, pan/zoom
│   └── map-overview.spec.ts     # MapOverview slice + explore button
playwright.config.ts
```

**Config:**
- `testDir: "./tests/e2e"`, `baseURL: "http://localhost:3000"`, `timeout: 90_000`
- Projects: `chromium-desktop` (1920×1080) and `chromium-mobile` (393×851 Pixel 5)
- `webServer`: auto-starts `npm run dev`; reuses existing server if already running
- Run: `npm run test:e2e` → `playwright test`

**Patterns to follow from existing specs:**
- Use `LOAD_TIMEOUT = 60_000` for initial page loads
- `waitUntil: "load"` in `page.goto()`
- Use `page.evaluate()` to access window globals (`window.lenis`, `window.map`)
- No `data-testid` attributes exist anywhere — use class selectors, role selectors, or add `data-testid` to specific elements as part of this work
- Never use `page.waitForTimeout()` — use `waitFor()` or `expect(...).toBeVisible()` with explicit timeout

---

## File to create

```
tests/e2e/scroll-drawers.spec.ts
```

Do not modify existing spec files. Do not modify `playwright.config.ts`.

---

## Test cases

### 1. Landing page — item scrolling (`/en`)

Goal: verify the home page (Lenis-driven, SliceZone) is scrollable and scroll position advances.

```
✓ Desktop: page scroll position advances after scrolling
✓ Mobile: page scroll position advances after scrolling
```

**Implementation notes:**
- Navigate to `/en`, wait for load
- Record initial scroll position via `page.evaluate(() => window.scrollY)`
- Trigger scroll: use `window.lenis.scrollTo(500)` if `window.lenis` is defined, else `window.scrollTo({ top: 500 })`
- Wait ~2s for animation then read `window.scrollY` again
- Assert that `scrollY > 0`
- On mobile, Lenis is present on the landing page (it renders `SmoothScroller` on all pages except `/map` and `/three`)

---

### 2. Map page — LandingDrawer (`/en/map`)

Goal: verify the landing-panel bottom drawer (mobile) and side panel (desktop) render, are scrollable, and on mobile covers the full bottom edge.

**Desktop:**
```
✓ Desktop: landing panel renders on map load
✓ Desktop: landing panel scroll container is scrollable (overflow works)
```

**Mobile:**
```
✓ Mobile: landing panel renders on map load
✓ Mobile: landing panel bottom edge is at (or near) the bottom of the viewport
✓ Mobile: landing panel scroll container is scrollable
```

**Implementation notes:**

The landing panel is visible on initial map load (`landingPanelOpen` defaults to `true`). There is no user interaction needed to open it.

Selectors:
- The scroll container inside ArticleDrawer carries class `article-drawer-scroll` — use `page.locator('.article-drawer-scroll')` as the target element
- On mobile, verify the drawer's bounding box bottom edge is at or near `viewportHeight` (allow ≤4px gap for subpixel rendering):
  ```ts
  const box = await page.locator('.article-drawer-scroll').boundingBox();
  expect(box!.y + box!.height).toBeGreaterThan(viewport.height - 4);
  ```

Verifying scrollability:
- Get the scroll container via `page.locator('.article-drawer-scroll').elementHandle()`
- Read `scrollHeight` and `clientHeight` via `page.evaluate()` — if `scrollHeight > clientHeight`, the container CAN scroll (its content overflows)
- Alternatively: set `scrollTop` via `page.evaluate()`, then read it back to confirm it moved

Note: The LandingPanel content (hero image, weather, facts, articles) is tall enough that it overflows the inset drawer height on most viewports. Do not assert a specific overflow amount — just assert `scrollHeight > clientHeight`.

---

### 3. Map page — ArticleDrawer (`/en/map`)

Goal: verify the article drawer opens when an article marker is clicked and that its scroll container is scrollable.

**Desktop:**
```
✓ Desktop: article drawer opens when a marker is clicked
✓ Desktop: article drawer scroll container is scrollable
```

**Mobile:**
```
✓ Mobile: article drawer opens when a marker is clicked
✓ Mobile: article drawer scroll container is scrollable
```

**Implementation notes:**

Opening the drawer:
- Wait for `.mapboxgl-marker` to appear in DOM (up to 60s — map init is slow)
- Click the first marker: `page.locator('.mapboxgl-marker').first().click()`
- After click, `articleSlug` state is set — the drawer transitions from landing-panel mode to article mode
- Wait for the article content to appear: wait for `.article-drawer-scroll` to contain visible content (e.g., wait for an `<h1>` or heading inside it to be visible)

Verifying scrollability (same technique as above):
- `page.evaluate()` on the `.article-drawer-scroll` element to read `scrollHeight` and `clientHeight`
- Assert `scrollHeight > clientHeight`

Note: article content is fetched from Prismic + Webflow — this can take 3–10s. Use a generous timeout (15–20s) when waiting for content to load inside the drawer.

---

## Acceptance criteria (from Linear)

- [ ] Mobile bug fixed: LandingDrawer scrolls and covers the bottom correctly
- [ ] Tests pass: landing page scroll (mobile + desktop)
- [ ] Tests pass: LandingDrawer scroll + bottom coverage (mobile + desktop)
- [ ] Tests pass: ArticleDrawer scroll (mobile + desktop)

---

## What NOT to touch

- `playwright.config.ts` — do not change
- `tests/e2e/landing-page.spec.ts`, `map-page.spec.ts`, `map-overview.spec.ts` — do not modify; they must still pass
- `animations/SmoothScrolling.tsx` — do not touch the Lenis/ScrollTrigger integration
- `components/map/Map3DClient.tsx` — do not touch anything except potentially the `.article-drawer-scroll` class wiring if that is the root cause of the mobile bug
- `customtypes/` — do not touch
- `public/theatre/*.json` — do not touch

---

## Running the new tests

```bash
npm run dev                                                      # terminal 1
npx playwright test tests/e2e/scroll-drawers.spec.ts            # terminal 2
npx playwright test tests/e2e/scroll-drawers.spec.ts --headed   # to see browser
npx playwright test                                              # run all tests to check no regressions
```
