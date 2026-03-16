# CONTEXT-NAT-7 — Add Map & Overview section to landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-7 only. Do not touch anything outside this scope.

---

## What to build

A new section on the homepage — the **2nd slice in the scroll order** — taller than the viewport to give the scroll animation room to breathe (`min-h-[200vh]`).

**Desktop (≥ md):** 50/50 split layout:
- **Left 50%:** Interactive Mapbox flat map (no Three.js, no 3D tiles) showing article location markers. Sticky — stays fixed while the right panel scrolls.
- **Right 50%:** Black background with heading + body text that reveals **line by line, scrubbed to scroll position** via GSAP ScrollTrigger. CTA button is static below the text — not animated.

**Mobile (< md):** Stacked layout:
- Map fills the full width at the top (fixed height, e.g. `h-[50vh]`)
- Text block stacks below the map — black background, same animation applies
- No overlay of text on top of the map on mobile

The map is interactive (pan, zoom, marker clicks) at all times on both layouts.

---

## Implementation status: DONE

Branch: `feature/nat-7-map-overview`

### Files created/modified

```
slices/MapOverview/
├── index.tsx        # The slice component (client component)
├── model.json       # Prismic slice schema
└── mocks.json       # Prismic mock data for slice simulator

slices/index.ts      # Registered map_overview slice
customtypes/home_page/index.json  # Updated home page custom type
prismicio-types.d.ts              # Updated generated types
```

---

## Prismic slice schema (`model.json`)

Fields on the slice (variation: `default`):
- `heading` — StructuredText (heading1/2/3 only, single-line config)
- `body` — StructuredText (multi: paragraph, strong, em, hyperlink)
- `cta_label` — Text
- `cta_link` — Link

---

## Implementation details

### Component: `slices/MapOverview/index.tsx`

`"use client"` component. Key constants:
```ts
const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const START_ZOOM = 1;
```

**Mapbox style:** `mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg` (custom satellite style, not dark-v11)

**On map load:** hides `star`, `sky`, and `atmosphere` layers that appear at low zooms in the custom style.

**scrollZoom disabled** — page scroll is not hijacked.

**No `NavigationControl`** — zoom is driven entirely by scroll.

### Data flow

Article locations fetched client-side in a `useEffect`:
```ts
const client = createClient();
const articles = await client.getAllByType("article_post", {
  lang: fullLocale,
  orderings: { field: "my.article_post.idx", direction: "asc" },
});
const locs = articlesToLocations(articles, getSimpleLocale(fullLocale));
```
Uses `useLocale()` hook for current locale. Fails silently — map still renders if fetch fails.

**Default pin:** While `locations` is empty, a red `16px` circle marker is rendered at `CUATRO_CIENEGAS_CENTER` via a raw `mapboxgl.Marker`.

### Scroll animation

The section is **pinned** for `+=600%` of scroll travel (6× the viewport height), giving a slow cinematic zoom. ScrollTrigger drives a GSAP timeline with two parallel tracks:

1. `zoomProxy.value` tweens from `START_ZOOM (1)` to `DEFAULT_ZOOM (10)` — map zoom is set via `map.jumpTo()` on each update, locked to `CUATRO_CIENEGAS_CENTER` to prevent drift.
2. Text lines reveal via `y` translate from `"100%"` → `"0%"` with `stagger: 0.08`, masked by `overflow: hidden` wrappers.

**Markers** are hidden until `zoomProxy.value >= DEFAULT_ZOOM - 0.3` (near the end of the zoom animation), then revealed via `setMarkersVisible(true)`.

Register plugins at the top of the file:
```ts
if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);
```

#### Text reveal technique

This implements a "Smooth line-by-line reveal scrubbed to scroll position." Each line slides upward from behind an invisible mask, as if emerging from below a clipping edge.

**Why not opacity-only:** A pure opacity fade is flat. The `y` + `overflow: hidden` technique gives a physical "reveal from below" feel that reads as deliberate and editorial, matching the NatGeo tone.

Do NOT use `AnimatedText.tsx` (it is a one-shot trigger on enter, not scrubbed).

**Step-by-step implementation:**

**1. Split text into lines and build overflow wrappers:**
```ts
const split = new SplitText(textRef.current, { type: "lines" });

// Wrap each line in an overflow:hidden container — this is the mask
split.lines.forEach((line) => {
    const wrapper = document.createElement("div");
    wrapper.style.overflow = "hidden";
    line.parentNode!.insertBefore(wrapper, line);
    wrapper.appendChild(line);
});
```

> **Why manual wrapping:** GSAP's `linesClass` adds a class to the line element itself, not a parent wrapper. For the mask to work, `overflow: hidden` must be on the *parent* of the animated element. Manual DOM insertion is the correct approach here.

**2. Set initial state and animate with ScrollTrigger scrub:**
```ts
gsap.set(split.lines, { y: "100%" });

const tl = gsap.timeline({
    scrollTrigger: {
        trigger: containerRef.current,
        start: "top 75%",
        end: "bottom 25%",
        scrub: 1,
    },
});

tl.to(split.lines, {
    y: "0%",
    stagger: 0.08,
    ease: "none",
});
```

**3. Full `useGSAP` block with cleanup:**
```ts
useGSAP(() => {
    if (!textRef.current || !containerRef.current) return;

    const split = new SplitText(textRef.current, { type: "lines" });

    split.lines.forEach((line) => {
        const wrapper = document.createElement("div");
        wrapper.style.overflow = "hidden";
        line.parentNode!.insertBefore(wrapper, line);
        wrapper.appendChild(line);
    });

    gsap.set(split.lines, { y: "100%" });

    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: containerRef.current,
            start: "top 75%",
            end: "bottom 25%",
            scrub: 1,
        },
    });

    tl.to(split.lines, {
        y: "0%",
        stagger: 0.08,
        ease: "none",
    });

    return () => {
        tl.kill();
        split.revert();
    };
}, { scope: containerRef });
```

#### Tuning parameters

| Parameter | Default | Notes |
|---|---|---|
| `start` | `"top 75%"` | When top of section hits 75% of viewport |
| `end` | `"bottom 25%"` | Full reveal completes before section exits viewport |
| `scrub` | `1` | 1s lag behind scroll finger — smooth, not snappy |
| `stagger` | `0.08` | 80ms between lines; increase for more dramatic cascade |
| `ease` | `"none"` | Linear is correct for scrubbed animations |

#### What to animate

Apply the animation to **both** the `heading` and `body` rich text elements using separate `SplitText` instances. The heading lines should fully reveal before the body lines begin — achieve this by offsetting their scroll trigger `start` values:

```ts
// heading reveals first (earlier start)
scrollTrigger: { start: "top 80%", end: "center 30%", scrub: 1 }

// body reveals second (later start)
scrollTrigger: { start: "top 50%", end: "bottom 20%", scrub: 1 }
```

**The CTA button is NOT animated.** It sits statically below the body text and is always visible at full opacity.

### Layout

#### Desktop (≥ md)

```
<section class="relative flex min-h-[200vh]">

  {/* LEFT: sticky map — stays fixed while right panel scrolls */}
  <div class="hidden md:block w-1/2 h-screen sticky top-0">
    // Mapbox container div, full height
    // MapMarkers rendered inside (returns null, side-effects only)
  </div>

  {/* RIGHT: scrolling text panel */}
  <div class="w-full md:w-1/2 bg-black text-white flex flex-col justify-center px-16 py-24">
    // heading — animated (text-heading utility class)
    // body — animated (text-body utility class)
    // CTA button — static, always visible, NOT animated
  </div>

</section>
```

#### Mobile (< md)

```
<section class="flex flex-col">

  {/* TOP: map, fixed height */}
  <div class="w-full h-[50vh]">
    // Mapbox container
  </div>

  {/* BOTTOM: text block stacked below map */}
  <div class="w-full bg-black text-white flex flex-col justify-center px-8 py-16 min-h-screen">
    // heading — animated
    // body — animated
    // CTA button — static
  </div>

</section>
```

**No text-over-map overlay on mobile.** Text is strictly below the map in DOM order and visually.

#### Shared layout rules

- The section uses `min-h-[200vh]` (desktop) so the right panel has enough scroll height for the scrubbed animation to play across the full text.
- `sticky top-0` on the left map panel keeps it in view while the right panel scrolls past it.
- Use theme tokens from `globals.css` — `text-heading`, `text-body`, `--color-turquoise` for accent, `--color-white` for text.
- Do **not** hardcode font sizes or colors inline — reference CSS variables.

### Text styling

Both `heading` and `body` use `RichText` with:
```ts
config={{
  textColor: "var(--color-pink)",
  animated: false,
  maxWidth: "100%",
  headingFont: "bamba",
  bodyFont: "averia",
  sizeMode: "display",
}}
```

### Action buttons

Two buttons added below the CTA:

1. **Explore** — round, NatGeo yellow (`#FFCC00`), black text, `material-symbols:map` icon. Routes to `/${locale}/map` via `router.push`.
2. **History** — round, black bg, yellow border + text (`#FFCC00`), `guidance:down-arrow` icon. Scrolls past the pinned section to `scrollTriggerRef.current?.end` using `window.lenis.scrollTo` (falls back to `window.scrollTo`).

Both buttons use `font-bamba-bold` class and `@iconify/react` icons.

### Marker click

```ts
const handleMarkerClick = (location: LocationData) => {
  setSelectedLocation(location);
  router.push(location.url);
};
```

---

## CRITICAL: Mapbox must be dynamically imported — never at module level

A previous bug broke the entire site by importing `mapbox-gl` at module level
in a homepage slice. It fires before `SmoothScrolling.tsx` initialises
Lenis+GSAP, corrupting scroll. `Map3DClient.tsx` imports it at the top level
and is safe only because it lives on a separate lazy-loaded route.

**The MapOverview slice is on the homepage. Use dynamic import only:**

```ts
const [MapboxGL, setMapboxGL] = useState<typeof import('mapbox-gl') | null>(null);

useEffect(() => {
  import('mapbox-gl').then((m) => {
    m.default.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;
    setMapboxGL(m.default);
  });
}, []);
```

Gate map initialisation on `MapboxGL !== null`. Do NOT `import mapboxgl from 'mapbox-gl'` at the top of the file.

**CSS:** The static `import "mapbox-gl/dist/mapbox-gl.css"` also cannot be used
here. Add it to `app/globals.css` instead:
```css
@import 'mapbox-gl/dist/mapbox-gl.css';
```

---

## CRITICAL: GSAP text animation must be completely independent of Mapbox

The `useGSAP` block that handles SplitText + ScrollTrigger for the text panel
**must never be inside, nested in, or gated on the Mapbox load `useEffect`**.
They are two separate, independent effects.

If you wrap the GSAP animation inside the Mapbox effect (or add a mapbox-ready
check), the text animation only initialises after the map loads — text will not
animate on scroll and the smoke test scroll will break.

Correct structure (two independent effects):
```ts
// Effect 1: Mapbox init — gated on MapboxGL state
useEffect(() => {
  if (!MapboxGL || !mapContainer.current) return;
  // init map ...
}, [MapboxGL]);

// Effect 2: GSAP text animation — completely independent
useGSAP(() => {
  if (!textRef.current) return;
  // SplitText + ScrollTrigger ...
}, { scope: containerRef });
```

---

## Smoke tests that must still pass

`tests/e2e/landing-page.spec.ts` already exists (NAT-14) and must not regress:

- Asserts `page.locator("[data-slice-type]")` elements are visible — Prismic
  automatically adds `data-slice-type="map_overview"` to the outer wrapper;
  no extra work needed, but the component must render without crashing.
- Scrolls the full page via `window.lenis.scrollTo(document.body.scrollHeight)`.
  If Mapbox `init` throws an unhandled error, the test will fail. Wrap map
  initialisation in try/catch and fail silently — map not rendering is
  acceptable, a crash is not.

Run tests with `npx playwright test tests/e2e/landing-page.spec.ts` to verify.

---

## Utility and import paths

```ts
import { useLocale }          from "@/utils/clientLocaleUtils";  // returns { locale: SimpleLocale }
import { getFullLocale }      from "@/i18n";                     // SimpleLocale → FullLocale (e.g. "en" → "en-us")
import { getSimpleLocale }    from "@/i18n";                     // FullLocale → SimpleLocale
import { articlesToLocations } from "@/utils/articleToLocation"; // ArticlePostDocument[] → LocationData[]
import { createClient }       from "@/prismicio";                // Prismic client
import type { LocationData }  from "@/components/map/types";
```

**Data fetch pattern for a client component** (locale is `SimpleLocale` here):
```ts
const { locale } = useLocale();                       // "en" | "es"
const fullLocale = getFullLocale(locale);              // "en-us" | "es-mx"

const articles = await client.getAllByType("article_post", {
  lang: fullLocale,
  orderings: { field: "my.article_post.idx", direction: "asc" },
});
const locations = articlesToLocations(articles, locale); // pass SimpleLocale
```

---

## What NOT to touch

- `Map3DClient.tsx` — do not import or modify
- `app/[lang]/map/page.tsx` — do not modify
- `app/[lang]/[[...slug]]/page.tsx` — only add slice to `SliceZone` registry, nothing else
- `animations/SmoothScrolling.tsx` — do not modify
- `customtypes/` — add the new slice type to Prismic via Slice Machine UI (`npm run slicemachine`), not by editing JSON directly

---

## Done looks like

- [ ] New `MapOverview` slice renders on the homepage as the 2nd section
- [ ] Section is `min-h-[200vh]` — enough scroll travel for the animation to play fully
- [ ] **Desktop:** 50/50 split, map sticky left, text scrolls right
- [ ] **Mobile:** map on top (`h-[50vh]`), text block stacked below — no text overlaid on map
- [ ] Left panel: Mapbox flat (satellite) map, article markers visible, interactive (pan/zoom/click)
- [ ] Marker click navigates to the correct article URL
- [ ] Map scroll zoom disabled — page scroll is not hijacked
- [ ] Right panel: heading lines reveal first, body lines reveal second, both scrubbed to scroll (600% scroll travel, pinned)
- [ ] CTA button is static below the body text — always visible, not animated
- [ ] Explore button navigates to `/map`, History button scrolls past the section
- [ ] Animation applies on mobile (stacked layout) as well as desktop
- [ ] Uses `text-heading` / `text-body` utility classes and `RichText` with `var(--color-pink)` / `sizeMode: "display"` — no hardcoded font sizes or colors
- [ ] Mapbox token read from `process.env.NEXT_PUBLIC_MAPBOX_TOKEN` (not hardcoded)
- [ ] Slice registered in `slices/index.ts` and visible in Slice Machine
- [ ] No console errors from Mapbox, GSAP, or ScrollTrigger
- [ ] Does not regress `/map` route or `Sequence` slice above it
- [ ] `mapbox-gl` is imported dynamically inside `useEffect` — never at module level
- [ ] GSAP text animation `useGSAP` is a separate, independent effect from the Mapbox init effect
- [ ] `app/globals.css` has `@import 'mapbox-gl/dist/mapbox-gl.css'` (not a static component import)
- [ ] `tests/e2e/landing-page.spec.ts` passes (all sections render, scroll does not crash)