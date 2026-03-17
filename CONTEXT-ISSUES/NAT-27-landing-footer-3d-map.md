# CONTEXT-NAT-27 — Enhance landing page footer with 3D map

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-27 only. Do not touch anything outside this scope.

---

## What to build

Enhance the landing page footer so it contains a **simplified interactive 3D Mapbox map** (flat satellite, no Three.js 3D tiles) that loads lazily only as the user scrolls toward it. The issue description suggests using Suspense to load it only as the user approaches.

---

## Current footer architecture

**`components/layout/Footer.tsx`** — rendered in `app/[lang]/layout.tsx` (line 131) after all page content. It is a client component that renders:
- A "CONTINUE EXPLORING / CONTINUAR EXPLORANDO" CTA button linking to the map
- Privacy/legal links
- Copyright text
- No map

The footer is **hidden on map pages** (checks `pathSegments[1] === 'map'` or `'mapa'`).

**Key constraint from CONTEXT.md:** `Map3DClient.tsx` imports `mapboxgl`, `ThreejsSceneLayer`, and `THREE` at module level — it fires before Lenis+GSAP initialise if used anywhere other than its own lazy-loaded route. Do NOT use `Map3DClient` in the footer.

---

## Existing lazy-loading patterns

**`slices/index.ts`** — all slices use `next/dynamic()` for code splitting:
```ts
map_overview: dynamic(() => import('./MapOverview')),
```

**`slices/MapOverview/index.tsx`** — uses `IntersectionObserver` to defer Mapbox GL loading until the section scrolls into view:
```ts
const observer = new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) return;
  observer.disconnect();
  // dynamic import inside callback
  const [mapboxgl] = await Promise.all([
    import("mapbox-gl").then((m) => m.default),
    import("mapbox-gl/dist/mapbox-gl.css" as string),
  ]);
  // init map ...
}, { threshold: 0.1 });
observer.observe(containerRef.current);
```

This is the correct pattern for adding any map to a homepage slice. `mapbox-gl/dist/mapbox-gl.css` is already in `app/globals.css` via `@import`.

No `<Suspense>` boundaries exist in the codebase — the Linear issue mentions Suspense but `next/dynamic()` + `IntersectionObserver` is the established pattern here. Use that.

---

## Approach: new `MapFooter` Prismic slice

The cleanest approach is a new Prismic slice (`MapFooter`) that replaces or wraps the existing `Footer` component. Alternatively, the existing `Footer` component can be enhanced to include the map.

**Recommendation:** Keep the existing `Footer.tsx` for non-landing pages, and add a new `SliceFooter` (or `FooterWithMap`) slice that renders only on the home page as the last slice in the scroll story.

**Why a slice rather than modifying Footer:** The landing page is entirely slice-driven. Adding a slice gives full Prismic CMS control over footer content and ensures Lenis/GSAP initialisation order is respected.

---

## Implementation

### Component: new `slices/FooterMap/index.tsx`

`"use client"` component. Structure:

```
<section ref={containerRef} class="relative w-full min-h-screen bg-black">
  {/* Map fills entire section */}
  <div ref={mapRef} class="absolute inset-0 w-full h-full" />

  {/* Footer content overlaid on map */}
  <div class="absolute bottom-0 left-0 right-0 z-10 p-8 bg-gradient-to-t from-black/80 to-transparent">
    {/* CTA, copyright, links */}
  </div>
</section>
```

**Map initialization** — follow the MapOverview `IntersectionObserver` pattern exactly:
1. `useEffect` with `IntersectionObserver` observing `containerRef`
2. When intersecting: dynamic import `mapbox-gl` → init flat satellite map
3. `scrollZoom: false` — same as MapOverview
4. No Three.js, no 3D tiles, no `mapbox-3d-tiles`
5. Use the same satellite style as MapOverview: `mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg`

**CRITICAL: `mapbox-gl` must be dynamically imported inside the IntersectionObserver callback — never at module level.** See CONTEXT.md and NAT-7 context for the reason (Lenis init corruption).

**Cleanup:** Destroy map instance in `useEffect` cleanup:
```ts
return () => { mapInstance.current?.remove(); };
```

### Prismic slice schema fields (optional, keep minimal)

This can be a static component with no Prismic fields at all — footer content (copyright, links) can be hardcoded or driven by i18n strings. If Prismic fields are needed:
- `cta_label` — Text
- `cta_link` — Link

### Registration

Add to `slices/index.ts`:
```ts
footer_map: dynamic(() => import('./FooterMap')),
```

Add to `slices/index.ts` export and register via `npm run slicemachine` (do NOT edit `customtypes/` JSON directly).

### Footer visibility on landing page

Once the `FooterMap` slice is the last slice on the landing page in Prismic, the layout-level `<Footer>` should be hidden for the home page. In `app/[lang]/layout.tsx`:
```ts
{!isMapPage && !isHomePage && <Footer locale={lang as SimpleLocale} />}
```

Where `isHomePage` checks `pathSegments.length === 1` (just the lang segment).

---

## What NOT to touch

- `Map3DClient.tsx` — do not import or reference
- `animations/SmoothScrolling.tsx` — do not modify
- `components/layout/Footer.tsx` — leave existing footer for non-landing pages
- Any existing slice components

---

## Done looks like

- [ ] Landing page ends with a full-viewport section containing an interactive flat Mapbox satellite map
- [ ] Map loads lazily via `IntersectionObserver` — not until user scrolls near the footer
- [ ] No crash on initial page load; no Lenis/GSAP init issues
- [ ] Footer content (CTA, copyright, links) overlaid on map
- [ ] Map renders correctly on desktop and mobile
- [ ] Existing footer still appears on article pages and other non-landing pages
- [ ] `mapbox-gl` is dynamically imported inside the observer callback, never at module level
- [ ] No console errors from Mapbox or GSAP
