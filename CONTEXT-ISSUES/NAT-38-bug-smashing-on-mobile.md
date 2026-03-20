# CONTEXT-NAT-38 — Bug smashing on mobile

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-38 only. Do not touch anything outside this scope.

---

## Goal

Fix four mobile bugs on the `/map` page and article drawer. All are isolated, non-overlapping changes.

---

## Bug 1 — Hide map controls when drawer is open (Mobile)

### Current state

Three sets of map controls exist:

1. **Pegman** — custom React component rendered in `components/map/Map3DClient.tsx:1311` inside a `<div ref={mapControlsWrapperRef} className="map-controls-wrapper">`. Always visible; no drawer-state awareness.
2. **Zoom in/out (NavigationControl)** — added via `map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-left')` at line 1170. Renders as `.mapboxgl-ctrl-bottom-left`.
3. **Refresh (ResetViewControl)** — custom Mapbox `IControl` class defined at lines 428–509, added at line 1171. Also renders into `.mapboxgl-ctrl-bottom-left`.

`app/globals.css:120-129` currently hides ALL `.mapboxgl-ctrl-*` containers globally on mobile (`max-width: 767px`). So items 2 and 3 are already hidden on all mobile regardless of drawer state. But Pegman (item 1) is a custom React component unaffected by that CSS rule and remains visible.

Drawer state lives in `Map3DClient.tsx`:
- `articleSlug` (line 629) — non-null when ArticleDrawer is open
- `landingPanelOpen` (line 632-636) — true when LandingPanel is open
- `isDrawerOpenRef` (line 645) — ref kept in sync with `articleSlug` via `useEffect` at line 750-751

No existing logic hides `.map-controls-wrapper` based on drawer state.

### Fix approach

In `Map3DClient.tsx`, derive a boolean `isAnyDrawerOpen = !!(articleSlug || landingPanelOpen)` and conditionally hide `.map-controls-wrapper` (either via `display: none` / `visibility: hidden`, or by adding a CSS class). On mobile only (check via a media query or `isMobile` state if one exists).

Additionally, update `globals.css` so that the Mapbox native controls (`.mapboxgl-ctrl-*`) are hidden on mobile **only** when a drawer is open, rather than globally — this requires toggling a class on the map container div and targeting it in CSS. Alternatively, keep the global hide and only worry about Pegman.

### Files in scope

| File | Action |
|---|---|
| `components/map/Map3DClient.tsx` | Conditionally hide `.map-controls-wrapper` based on drawer state on mobile |
| `app/globals.css` | Optionally refine Mapbox controls CSS (currently global mobile hide) |

---

## Bug 2 — YouTube videos not showing in ArticleDrawer (Mobile)

### Current state

Article content in the drawer comes from Webflow CMS as raw HTML, fetched via `app/api/webflow/[slug]/route.ts` and rendered in `components/map/ArticleDrawerContent.tsx`.

**Rendering path:**
- `ArticleDrawerContent.tsx:164-193` sets `innerHTML` directly on a div (not via React) to avoid re-rendering destroying event listeners
- `activateEmbeddedScripts()` (lines 102-115) manually re-executes `<script>` tags from the HTML
- The div with id `webflow-richtext` receives the raw Webflow HTML at line 220-224

**CSS for videos (`app/globals.css`):**
```css
.webflow-richtext .w-richtext-figure-type-video > div {
  padding-bottom: 56.25%;
  height: 0;
  /* creates 16:9 box */
}
.webflow-richtext .w-richtext-figure-type-video iframe {
  position: absolute;
  /* fills the box */
}
```

**Drawer mobile constraints (`ArticleDrawer.tsx:28-30`):**
- `MOBILE_INSET_H = '40vh'` (peek/collapsed state)
- `MOBILE_FULL_H = '70vh'` (expanded state)
- Scroll container at lines 415-432: `overflowY: auto`, `touchAction: pan-y`

**Likely root cause:** The `padding-bottom: 56.25%; height: 0` technique creates a zero-height container whose padding establishes the box, with the iframe positioned absolutely inside it. This technique requires the parent to have a `position: relative` and a non-zero rendered height. Inside a flex column with `overflow: hidden` and constrained height, the padding-bottom trick can collapse on mobile if the parent container is `height: 0` or if `position: relative` is missing.

Also suspect: Webflow sometimes embeds YouTube as a direct `<figure class="w-richtext-figure-type-video"><iframe ...></iframe></figure>` (without the wrapper `<div>`). `globals.css` has an alternative rule for this: `figure.w-richtext-figure-type-video > iframe { aspect-ratio: 16/9 }`.

No consent/cookie blocking found.

### Fix approach

Investigate the actual HTML structure of a Webflow article that contains a YouTube video. Then ensure the CSS in `globals.css` for `.webflow-richtext` video containers correctly handles both HTML variants (with and without the wrapper `<div>`), with `position: relative` on the container and `max-width: 100%` on the iframe. May need to add `min-height` or switch to `aspect-ratio: 16/9` on the container instead of the padding-bottom trick.

### Files in scope

| File | Action |
|---|---|
| `app/globals.css` | Fix video container CSS for `.webflow-richtext` (likely the padding-bottom technique) |
| `components/map/ArticleDrawerContent.tsx` | Possibly add `position: relative` to the richtext container div if missing |

---

## Bug 3 — OverviewMap buttons not translating to Spanish on `/es`

### Current state

**File:** `slices/MapOverview/index.tsx`

Two hardcoded English button labels (not run through any translation layer):
- Line 498: `"Navigate the landscape"` (aria: `"Explore the map"`) — calls `handleExplore()` → routes to `/${locale}/map`
- Line 508: `"How did we get here?"` (aria: `"Continue scrolling"`) — calls `handleHistory()` → Lenis scroll to next section

The component is `"use client"` and likely has access to the locale.

**i18n system:**
- `utils/clientLocaleUtils.ts` exports `useLocale()` → returns `{ locale: "en" | "es", isSpanish: boolean }`
- No centralized translation dictionary — each component defines its own content object
- **Pattern to follow** (from `slices/FooterMap/index.tsx:50-92`):

```typescript
const content = {
  en: {
    buttonExplore: "Navigate the landscape",
    buttonHistory: "How did we get here?",
    ariaExplore: "Explore the map",
    ariaHistory: "Continue scrolling",
  },
  es: {
    buttonExplore: "Navega el paisaje",
    buttonHistory: "¿Cómo llegamos aquí?",
    ariaExplore: "Explorar el mapa",
    ariaHistory: "Continuar desplazándose",
  },
};

const { locale } = useLocale();
const t = content[locale] ?? content.en;
```

Then replace hardcoded strings with `t.buttonExplore`, `t.buttonHistory`, etc.

**Note:** Confirm the Spanish translations are correct — adjust the strings above if PG provides different copy.

### Files in scope

| File | Action |
|---|---|
| `slices/MapOverview/index.tsx` | Add `useLocale()`, define content object, replace hardcoded button strings |

---

## Bug 4 — Story cards too large on mobile

### Current state

**File:** `components/map/LandingPanelArticles.tsx`

Cards in the LandingPanel horizontal scroll:
- `CARD_W = 360` (line 17) — fixed pixel width for all screen sizes, **no responsive variants**
- `CARD_GAP = 12` (line 18)
- Card height: determined by `paddingBottom: '90%'` on the image area (line 110), making the image ~324px tall for a 360px wide card — aspect ratio ≈ 1.1:1 (slightly wider than tall)
- `flex: '0 0 360px'` on each card button (line 82)
- Container: `display: flex, gap: 12px, overflowX: auto` (lines 48-66)

At 360px per card on a typical 390px-wide iPhone, only ~1 card is fully visible — far too large.

### Target

**~3.5 cards visible at once** in the horizontal scroll — use this as the sizing constraint. Maintain a **squarish aspect ratio** (similar to Google Maps cards, roughly 1:1).

Calculation for 3.5 visible cards on a 390px screen:
```
card_width = (viewport_width - (visible_cards * gap)) / 3.5
           ≈ (390 - (4 * 12)) / 3.5
           ≈ 342 / 3.5
           ≈ ~98px
```
That feels small; more realistically the LandingPanel may be full-width with the formula:
```
card_width ≈ 100vw / 3.5 - gap ≈ ~99px
```
Or alternatively, use `calc((100vw - X * gap) / 3.5)` and let the browser compute it. Check actual LandingPanel width in `Map3DClient.tsx` to determine if it's full-width on mobile.

A Google Maps card is roughly 150-180px wide on mobile. May need to adjust the "3.5 visible" rule or check with PG — the exact number may be based on a wider panel.

**Aspect ratio fix:** Change `paddingBottom: '90%'` to `paddingBottom: '100%'` for a perfect 1:1 square, or use `aspect-ratio: 1` in CSS.

### Files in scope

| File | Action |
|---|---|
| `components/map/LandingPanelArticles.tsx` | Make `CARD_W` responsive (remove fixed 360px); set squarish aspect ratio on image |

---

## Implementation order

These bugs are independent. Suggested order (easiest → most investigative):

1. **Bug 3** — OverviewMap i18n (pure string addition, no risk)
2. **Bug 4** — Story card sizing (CSS/sizing tweak)
3. **Bug 1** — Map controls visibility (state wiring in Map3DClient)
4. **Bug 2** — YouTube videos (requires inspecting real Webflow HTML)

---

## Do NOT touch

- `components/map/Map3DClient.tsx` internal state structure (only add a derived boolean + conditional render)
- `animations/SmoothScrolling.tsx`
- Any Prismic schemas (`customtypes/`)
- `slices/HorizontalScroll/` — this is a different component from the LandingPanel story cards
- Any other slices not named in this file

---

## Verification

- [ ] Map controls (Pegman) hidden on mobile when LandingPanel or ArticleDrawer is open; reappear on close
- [ ] YouTube videos in ArticleDrawer render correctly on a real mobile device (or narrow viewport DevTools)
- [ ] `/es/` — OverviewMap buttons show Spanish text
- [ ] `/en/` — OverviewMap buttons still show English text
- [ ] Story cards on mobile show ~3.5 at once with squarish proportions
- [ ] `npm run build` passes
