# CONTEXT-NAT-7 — Add Map & Overview section to landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-7 only. Do not touch anything outside this scope.

---

## What to build

A new full-viewport section on the homepage — the **2nd slice in the scroll order** — with a 50/50 split layout:

- **Left 50%:** Interactive Mapbox flat map (no Three.js, no 3D tiles) showing article location markers
- **Right 50%:** Black background with a text block that reveals **word by word, scrubbed to scroll position** via GSAP ScrollTrigger

The section is scroll-triggered: as the user scrolls through it, text progressively reveals. The map is interactive (pan, zoom, marker clicks) at all times.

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
2. `split.words` opacity tweens from 0→1 with `stagger: 0.08`.

**Markers** are hidden until `zoomProxy.value >= DEFAULT_ZOOM - 0.3` (near the end of the zoom animation), then revealed via `setMarkersVisible(true)`.

```ts
scrollTriggerRef.current = ScrollTrigger.create({
  trigger: containerRef.current,
  start: "top top",
  end: "+=600%",
  pin: true,
  scrub: 1,
  animation: tl,
});
```

`SplitText` is applied to the `textRef` div (which wraps both heading and body via `RichText`). The `split.revert()` cleanup is returned from `useGSAP`.

### Layout

```
<section ref={containerRef} className="relative w-full h-screen">
  {/* Map: full screen on mobile, left half on desktop */}
  <div className="absolute inset-0 md:relative md:float-left md:w-1/2 md:h-full">
    <div ref={mapContainerRef} className="w-full h-full" />
    {/* MapMarkers rendered when map loaded + markersVisible */}
  </div>

  {/* Text: bottom overlay on mobile, right half on desktop */}
  <div className="absolute bottom-0 ... md:absolute md:inset-y-0 md:right-0 md:left-1/2 bg-black/80 md:bg-black ...">
    <div ref={textRef}>
      {/* heading via RichText */}
      {/* body via RichText */}
      {/* cta_label / cta_link anchor */}
      {/* Explore + History buttons */}
    </div>
  </div>
</section>
```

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

## What NOT to touch

- `Map3DClient.tsx` — do not import or modify
- `app/[lang]/map/page.tsx` — do not modify
- `app/[lang]/[[...slug]]/page.tsx` — only add slice to `SliceZone` registry, nothing else
- `animations/SmoothScrolling.tsx` — do not modify
- `customtypes/` — add the new slice type to Prismic via Slice Machine UI (`npm run slicemachine`), not by editing JSON directly

---

## Done looks like

- [x] New `MapOverview` slice renders on the homepage as the 2nd section
- [x] Left panel: Mapbox flat (satellite) map, article markers visible, interactive (pan/click)
- [x] Marker click navigates to the correct article URL
- [x] Right panel: text reveals word by word as user scrolls through the section (600% scroll travel, pinned)
- [x] Map scroll zoom disabled — page scroll is not hijacked
- [x] Uses `RichText` component with `var(--color-pink)` and `sizeMode: "display"`, no hardcoded font sizes
- [x] Mapbox token read from `process.env.NEXT_PUBLIC_MAPBOX_TOKEN` (not hardcoded)
- [x] Slice registered in `slices/index.ts` and visible in Slice Machine
- [x] No console errors from Mapbox, GSAP, or ScrollTrigger
- [x] Does not regress `/map` route or `Sequence` slice above it
- [x] Mobile layout: map full screen, text overlays from bottom
- [x] Explore button navigates to `/map`, History button scrolls past the section
