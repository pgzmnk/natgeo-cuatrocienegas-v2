# CONTEXT-NAT-7 — Add Map & Overview section to landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-7 only. Do not touch anything outside this scope.

---

## What to build

A new full-viewport section on the homepage — the **2nd slice in the scroll order** — with a 50/50 split layout:

- **Left 50%:** Interactive Mapbox flat map, scroll-driven zoom (START_ZOOM=1 → DEFAULT_ZOOM=10)
- **Right 50%:** Black background with text that **reveals word by word, changing from dim to pink**, scrubbed to scroll position via GSAP ScrollTrigger

The section is **pinned** for `+=600%` scroll distance while the animation plays. When scroll completes, the section slides up out of view and the next slice rolls in.

---

## Files to create / modify

```
slices/MapOverview/
├── index.tsx        # The slice component
├── model.json       # Prismic slice schema
└── mocks.json       # Prismic mock data for slice simulator
```

Register the new slice in `slices/index.ts`:
```ts
map_overview: dynamic(() => import('./MapOverview')),
```

Add `--color-yellow: #FFCC00` to the `@theme` block in `app/globals.css` (NatGeo brand yellow, used for action buttons).

---

## Prismic slice schema (`model.json`)

Fields on the slice:
- `heading` — Rich text (title for the right panel)
- `body` — Rich text (paragraph copy for the right panel)
- `cta_label` — Text (button label, e.g. "Explore the map")
- `cta_link` — Link (points to `/map`)

---

## Data flow

Fetch article locations **inside the slice** using `createClient()` — keeps the slice self-contained.

```ts
const client = createClient();
const articles = await client.getAllByType("article_post", {
    lang: fullLocale,
    orderings: { field: "my.article_post.idx", direction: "asc" },
});
const locations = articlesToLocations(articles, getSimpleLocale(fullLocale));
```

Use `useLocale()` to get the current locale client-side, and `getFullLocale` / `getSimpleLocale` from `@/i18n`.

---

## Map implementation

**Do not use `Map3DClient` or `ThreejsSceneLayer`.** Build a minimal Mapbox map.

Reuse existing components:
- `components/map/MapMarkers.tsx` — accepts `map`, `articles: LocationData[]`, `selectedLocation`, `onMarkerClick`
- `components/map/types.tsx` — `LocationData` type
- `utils/articleToLocation.ts` — `articlesToLocations()`

### ⚠️ Critical: Dynamic import — do NOT import mapbox-gl at module level

`mapbox-gl` is a browser-only library with no SSR support. Importing it at module level in a Next.js "use client" component causes a server/client mismatch that cascades into hydration errors in **other unrelated slices** downstream (React throws away server HTML and re-renders from scratch, surfacing DOM mutations from browser extensions).

**The fix, emulating the Sequence slice pattern:** use `import type` only at the top, and dynamically import inside an `IntersectionObserver` callback (which only runs client-side):

```ts
import type MapboxGL from "mapbox-gl";
type MapboxModule = typeof MapboxGL;

// refs for runtime instances
const mapRef = useRef<InstanceType<MapboxModule["Map"]> | null>(null);
const mapboxRef = useRef<MapboxModule | null>(null);
```

```ts
// Init Mapbox only when the section scrolls near the viewport
useEffect(() => {
  const container = mapContainerRef.current;
  if (!container) return;

  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting || mapRef.current) return;
      observer.disconnect();

      // @ts-ignore — no type declarations for CSS file imports
      const [mapboxgl] = await Promise.all([
        import("mapbox-gl").then(m => m.default),
        import("mapbox-gl/dist/mapbox-gl.css"),
      ]) as [MapboxModule, unknown];

      mapboxRef.current = mapboxgl;
      mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

      const map = new mapboxgl.Map({
        container,
        style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
        center: CUATRO_CIENEGAS_CENTER,
        zoom: START_ZOOM,
        scrollZoom: false,
      });

      map.on("load", () => {
        map.getStyle().layers.forEach((layer) => {
          if (/star|sky|atmosphere/i.test(layer.id)) {
            map.setLayoutProperty(layer.id, "visibility", "none");
          }
        });
        setMapLoaded(true);
      });

      mapRef.current = map;
    },
    { rootMargin: "200px" } // preload 200px before it enters viewport
  );

  observer.observe(container);

  return () => {
    observer.disconnect();
    mapRef.current?.remove();
    mapRef.current = null;
  };
}, []);
```

### Map constants

```ts
const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const START_ZOOM = 1;
```

### Markers

- **Red center dot** (16px circle, `#e63030`) — shown when `!markersVisible` (zoomed out). Created via `mapboxRef.current.Marker`. Remove on cleanup.
- **Article markers** (`MapMarkers` component) — shown when `markersVisible === true` (zoom near DEFAULT_ZOOM). `markersVisible` is toggled inside the GSAP `onUpdate` based on zoom value, so it reverses on scroll-up.

```ts
// markersVisible toggles based on scroll progress — reversible
setMarkersVisible(zoomProxy.value >= DEFAULT_ZOOM - 0.3);
```

---

## GSAP / ScrollTrigger — late-init pattern

### ⚠️ Critical: use `useHydrationReady` not a simple `mounted` flag

The naive `mounted` pattern (`useState(false)` + `useEffect(() => setMounted(true))`) is not sufficient. `useGSAP` uses `useLayoutEffect` internally — even when the guard returns early, the `useLayoutEffect` still **registers and fires synchronously during React's hydration commit phase**, stalling hydration of subsequent slices.

`useHydrationReady` (from `@/hooks/useHydrationReady`) defers via `useEffect` + `requestAnimationFrame` + timeout, so `useGSAP` only activates **after React has fully hydrated the entire page**, fonts are loaded, and multiple frames have painted. This is the same pattern used by the `Sequence` slice.

```ts
const ready = useHydrationReady(); // gates the entire GSAP block
```

Register plugins at module level with a `typeof window` guard (same as Sequence):
```ts
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}
```

### Animation

```ts
useGSAP(
  () => {
    if (!ready || !textRef.current || !containerRef.current) return;

    const split = new SplitText(textRef.current, { type: "words" });

    // Resolve CSS variable to concrete hex — GSAP cannot interpolate to var()
    const pink = getComputedStyle(document.documentElement)
      .getPropertyValue("--color-pink").trim() || "#FFE8E8";

    // Set all words to dim starting color
    gsap.set(split.words, { color: "rgba(255,232,232,0.12)" });

    const zoomProxy = { value: START_ZOOM };
    const tl = gsap.timeline();

    // Track 1: scroll drives map zoom
    tl.to(zoomProxy, {
      value: DEFAULT_ZOOM,
      ease: "none",
      onUpdate() {
        mapRef.current?.jumpTo({ zoom: zoomProxy.value, center: CUATRO_CIENEGAS_CENTER });
        setMarkersVisible(zoomProxy.value >= DEFAULT_ZOOM - 0.3);
      },
    }, 0);

    // Track 2: words light up one-by-one — reverses on scroll-up automatically via scrub
    tl.to(split.words, { color: pink, stagger: 0.15, ease: "none" }, 0);

    scrollTriggerRef.current = ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top",
      end: "+=600%",
      pin: true,
      scrub: 1,
      animation: tl,
      // When scroll exits bottom: slide section up, next slice rolls in
      onLeave: () => {
        gsap.to(containerRef.current, { yPercent: -100, duration: 0.6, ease: "power2.inOut" });
      },
      // When scrolling back up into it: slide back down
      onEnterBack: () => {
        gsap.to(containerRef.current, { yPercent: 0, duration: 0.6, ease: "power2.inOut" });
      },
    });

    return () => { split.revert(); };
  },
  { scope: containerRef, dependencies: [ready] }
);
```

---

## Text color animation — RichText inline style conflict

### ⚠️ Critical: pass `textColor="inherit"` to RichText, set color on the container

`RichText` renders `style={{ color: textColor }}` as inline styles on every heading/paragraph element. If you pass `textColor="var(--color-pink)"`, those inline styles fight GSAP's color animation on the word spans and the animation doesn't work.

**Fix:** Set `textColor="inherit"` on both RichText components, and set the initial dim color on the `textRef` container div. GSAP then animates the word spans freely.

```tsx
<div ref={textRef} style={{ color: "rgba(255,232,232,0.12)" }}>
  <RichText field={slice.primary.heading} config={{ textColor: "inherit", ... }} />
  <RichText field={slice.primary.body} config={{ textColor: "inherit", ... }} />
</div>
```

The buttons must be **outside** `textRef` — SplitText would otherwise split and dim button labels too.

---

## Layout

```
<section ref={containerRef} className="relative w-full h-screen">

  {/* LEFT: map */}
  <div className="absolute inset-0 md:relative md:float-left md:w-1/2 md:h-full">
    <div ref={mapContainerRef} className="w-full h-full" />
    {/* MapMarkers — only when markersVisible */}
  </div>

  {/* RIGHT: text panel */}
  <div className="absolute ... md:left-1/2 bg-black/80 md:bg-black flex flex-col justify-end md:justify-center px-6 md:px-16 py-8 md:py-24">
    <div ref={textRef} style={{ color: "rgba(255,232,232,0.12)" }}>
      {/* RichText heading + body — textColor="inherit" */}
    </div>
    {/* CTA link + action buttons — outside textRef */}
    <div className="flex items-center gap-4 mt-2">
      {/* Explore: backgroundColor var(--color-yellow), color #000 */}
      {/* History: outline style, color + borderColor var(--color-yellow) */}
    </div>
  </div>

</section>
```

Mobile: map fills full screen behind text overlay at bottom. Desktop: 50/50 split.

---

## What NOT to touch

- `Map3DClient.tsx` — do not import or modify
- `app/[lang]/map/page.tsx` — do not modify
- `app/[lang]/[[...slug]]/page.tsx` — only add slice to `SliceZone` registry
- `animations/SmoothScrolling.tsx` — do not modify
- `customtypes/` — add the new slice type via Slice Machine UI, not by editing JSON directly

---

## Done looks like

- [ ] `MapOverview` slice renders as 2nd section on homepage
- [ ] Left: Mapbox map, initialised lazily via IntersectionObserver (200px rootMargin), starts at zoom 1
- [ ] Red center dot visible when zoomed out, disappears when article markers appear
- [ ] Article markers (`MapMarkers`) appear only when zoom nears DEFAULT_ZOOM (10), reversible on scroll-up
- [ ] Right: text starts as dim ghost (`rgba(255,232,232,0.12)`), words light up to `--color-pink` word-by-word on scroll — reverses on scroll-up
- [ ] Section pinned for `+=600%` scroll, slides up on exit, slides back on re-entry
- [ ] GSAP initialized via `useHydrationReady` — no hydration errors in downstream slices
- [ ] `mapbox-gl` never imported at module level — only `import type` + dynamic import inside IntersectionObserver
- [ ] Buttons use `--color-yellow` (#FFCC00) — Explore: yellow fill / black text; History: yellow outline
- [ ] `--color-yellow: #FFCC00` added to `@theme` block in `app/globals.css`
- [ ] No hydration errors, no console errors
- [ ] Does not regress `/map` route or `Sequence` slice
