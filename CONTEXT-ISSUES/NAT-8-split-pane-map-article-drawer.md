# CONTEXT-NAT-8 — Split pane: Map ↔ Article Drawer — immersive unified experience

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-8 only. Do not touch anything outside this scope.

---

## What to build

Refactor the `/map` page so that clicking an article marker or list item opens an **animated drawer** instead of navigating away. The drawer slides in from the right (desktop) or rises from the bottom (mobile). The map stays live and interactive behind it at all times.

---

## Interaction model

### Desktop
- Drawer slides in from the **right**, covering **50% of viewport width**
- Map reflows/pans into the remaining 50%
- Close: click outside, Escape key, or drag drawer off-screen
- Switching articles: content animates out → new article in, drawer stays open

### Mobile
- Drawer rises from the **bottom** (Google Maps-style)
- Starts as a **peek** (title + hero), expands to **65vh** on tap/swipe up
- Full dismiss on swipe down
- Map remains visible and pannable above the drawer

### Shared
- `?article=slug` URL param drives drawer state (open/close, deep-link)
- Browser back button closes the drawer (use `router.push`, not `router.replace`)
- On page load with `?article=slug`, drawer opens immediately
- Spring physics throughout: `{ type: "spring", stiffness: 300, damping: 30 }`
- Map markers remain tappable while drawer is open

---

## Map camera behaviour on article open

When drawer opens for an article:
1. `map.flyTo({ center: article.coordinates, zoom: currentZoom + 2, pitch: 75, bearing: -30, duration: 1500 })`
2. After fly completes, begin **slow orbital rotation** — `requestAnimationFrame` loop incrementing `bearing` by ~0.05°/frame
3. User pan/pinch/tap immediately interrupts orbit (listen to `map.on('mousedown')` / `map.on('touchstart')` to pause)
4. On drawer close: stop orbit loop, `map.flyTo` back to pre-open camera state (zoom, bearing, pitch)
5. On article switch: re-fly to new location, restart orbit

> ⚠️ Camera orbit = additive `rAF` loop adjusting bearing only. Do NOT restructure Map3DClient's existing state or flyTo calls.

---

## Animation library

Use **Framer Motion** (`motion` package, v12.23.24 — already installed):
- `AnimatePresence` + `motion.div` for mount/unmount
- `drag` + `dragConstraints` + `onDragEnd` for swipe-to-dismiss on mobile
- Spring transition baseline: `{ type: "spring", stiffness: 300, damping: 30 }`
- **Do not use GSAP for the drawer** — keep it in the React/Framer Motion layer

---

## Files to touch

| File | Change |
|---|---|
| `app/[lang]/map/page.tsx` | Add `Suspense`-wrapped `useSearchParams` for `?article=slug` |
| `components/map/Map3DClient.tsx` | Lift selected-article state upward OR accept `selectedSlug` prop; add orbit rAF loop; pass callbacks to drawer |
| `components/map/ArticleDrawer.tsx` | **New** — drawer shell (Framer Motion, responsive desktop/mobile) |
| `components/map/ArticleDrawerContent.tsx` | **New** — renders article body in drawer context (fetch from Prismic by slug) |
| `components/map/ArticleSidebar.tsx` | Wire list-item clicks to trigger `?article=slug` URL param instead of navigation |
| `components/map/ArticleListItem.tsx` | Wire `onClick` to set `?article=slug` URL param |

---

## Existing state in Map3DClient

Key state to preserve and extend (do not restructure):
```ts
const [selectedArticle, setSelectedArticle] = useState<ArticlePostDocument | null>(null);
const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
```

Existing camera flyTo calls (do not remove or restructure — orbit is additive on top):
- Marker click: `zoom: 16, pitch: 45, bearing: 45, duration: 1500`
- `selectedLocation` change effect: `zoom: 17, pitch: 75, bearing: -30`
- Reset view: DEFAULT_VIEW `(zoom: 12, pitch: 55, bearing: 0)`

Orbit implementation approach:
```ts
const orbitRef = useRef<number | null>(null);
const orbitPausedRef = useRef(false);

function startOrbit() {
  orbitPausedRef.current = false;
  function frame() {
    if (!map.current || orbitPausedRef.current) return;
    map.current.setBearing(map.current.getBearing() + 0.05);
    orbitRef.current = requestAnimationFrame(frame);
  }
  orbitRef.current = requestAnimationFrame(frame);
}

function stopOrbit() {
  if (orbitRef.current) cancelAnimationFrame(orbitRef.current);
  orbitRef.current = null;
}
```

Pause on user interaction:
```ts
map.current.on('mousedown', () => { orbitPausedRef.current = true; });
map.current.on('touchstart', () => { orbitPausedRef.current = true; });
map.current.on('mouseup', () => { orbitPausedRef.current = false; }); // optionally resume
```

---

## ArticleDrawer component spec

### Props
```ts
interface ArticleDrawerProps {
  slug: string | null;          // null = drawer closed
  lang: string;
  onClose: () => void;
  onArticleChange?: (slug: string) => void;
}
```

### Desktop layout
```
<AnimatePresence>
  {slug && (
    <motion.div
      className="fixed right-0 top-0 h-full w-1/2 z-50 bg-white overflow-y-auto"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <ArticleDrawerContent slug={slug} lang={lang} />
    </motion.div>
  )}
</AnimatePresence>
```

### Mobile layout (bottom sheet)
```
<motion.div
  drag="y"
  dragConstraints={{ top: 0 }}
  onDragEnd={handleDragEnd}  // dismiss if dragged > 100px down
  className="fixed bottom-0 left-0 w-full h-[65vh] z-50 bg-white rounded-t-2xl"
  initial={{ y: "100%" }}
  animate={{ y: 0 }}
  exit={{ y: "100%" }}
>
  {/* drag handle */}
  <div className="w-12 h-1 bg-gray-300 rounded mx-auto mt-3" />
  <ArticleDrawerContent slug={slug} lang={lang} />
</motion.div>
```

### Overlay/scrim
```
<motion.div
  className="fixed inset-0 bg-black/40 z-40"
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  exit={{ opacity: 0 }}
  onClick={onClose}
/>
```

---

## ArticleDrawerContent component spec

Fetches article by slug from Prismic, renders it inline (no layout wrappers, no `<head>` tags).

### Loading state
Graph-paper skeleton styled in NatGeo palette (warm tans, earthy greens, muted ochres). Not a generic spinner.

```tsx
// Skeleton: CSS grid background mimicking graph paper
<div className="w-full h-full" style={{
  backgroundImage: `
    linear-gradient(to right, rgba(180,160,120,0.15) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(180,160,120,0.15) 1px, transparent 1px)
  `,
  backgroundSize: "24px 24px",
  backgroundColor: "#f5f0e8"
}} />
```

### 404 state
Elegant in-drawer message — keep the drawer open, do not dismiss.

### Article rendering
- Fetch: `client.getByUID("article_post", slug, { lang: fullLocale })`
- Render: `ArticleHero` + `<SliceZone>` (same pattern as `[[...slug]]/page.tsx`)
- **No layout wrappers, Navbar, or footer inside drawer**
- Scroll isolation: the drawer div itself is `overflow-y-auto`, not the page

### SEO behaviour
- **Do not update `<title>` or OG tags** when drawer opens — the map page retains its own meta. The drawer is an overlay, not a page navigation.
- The URL param `?article=slug` is sufficient for deep-linking; no additional head updates needed.

---

## Z-index and pointer-event layering

| Layer | z-index |
|---|---|
| Map (Mapbox) | 0 |
| Map markers | 10 |
| Scrim/overlay | 40 |
| Drawer | 50 |
| Navbar | 60 |

Mobile: `touch-action: none` on the drawer drag handle only. Leave the map layer untouched — Mapbox handles its own touch events below the drawer.

---

## URL routing pattern

```ts
// Open drawer
router.push(`?article=${slug}`, { scroll: false });

// Close drawer
router.push(pathname, { scroll: false }); // removes ?article param

// Read on load
const searchParams = useSearchParams();
const articleSlug = searchParams.get("article");
```

Use `router.push` (not `replace`) so browser back closes the drawer.

---

## What NOT to touch

- `Map3DClient.tsx` internal state structure — surgical additions only
- `ThreejsSceneLayer` or `mapbox-3d-tiles` initialisation
- `public/tilesets.json`, `public/map-points.geojson`, `public/map-road.geojson`
- `animations/SmoothScrolling.tsx`
- Prismic custom type schemas
- `Theatre.js` states in `public/theatre/`

---

## Done looks like

- [ ] Clicking a map marker or list item opens the drawer with the correct article
- [ ] Drawer animates in/out with spring physics — desktop (right) and mobile (bottom)
- [ ] Switching articles: smooth content swap, drawer stays open
- [ ] Swipe-to-dismiss works on mobile (Framer Motion `drag`)
- [ ] Map stays interactive (pan, zoom, marker tap) while drawer is open
- [ ] No gesture bleed-through: map gestures move map, drawer gestures interact with drawer
- [ ] `?article=slug` URL param set on open, cleared on close, enables sharing on article opened
- [ ] Browser back closes the drawer to clean map state
- [ ] Deep-link on page load opens drawer immediately
- [ ] Loading state shows graph-paper NatGeo skeleton
- [ ] 404 slug shows elegant in-drawer error, drawer stays open
- [ ] On drawer open, map flies to article location (currentZoom + 2) and begins slow orbital rotation
- [ ] User interaction pauses orbit; rotation stops on drawer close
- [ ] On drawer close, map returns to pre-open camera state (smooth transition)
- [ ] No regression on existing map marker rendering or camera behaviour
- [ ] Looks and feels like a unified map+article experience

---

# Implementation Plan

**Date**: 2026-03-16 | **Commit**: `cece94e` | **Linear**: NAT-8

---

## Overview

Replace the current "navigate-away-to-article" behavior on the `/map` page with an animated in-page drawer. The drawer slides from the right (desktop, 50% viewport) or rises from the bottom (mobile, 65vh). The map stays live behind it. `?article=slug` in the URL drives open/close state to make it easy to share. Cinematic orbital camera rotation starts when an article opens.

---

## Current State

- `Map3DClient.tsx` already uses `useSearchParams` for `?debug=true` only — no `?article` handling exists.
- `ArticleListItem` has a "Read Article →" `TransitionLink` that navigates away from the map.
- `MapMarkers` calls `onMarkerClick(location)` → `handleLocationSelect` which sets state + flies camera.
- `ArticleSidebar` is an absolute-positioned overlay inside the map container div.
- **No drawer, no orbit logic, no Suspense boundary** on the map page.
- `ArticleHero` uses `useScroll({ target: sectionRef })` with no container — defaults to viewport scroll. In the drawer, the scroll container must be passed explicitly to make parallax work.

---

## What We Are NOT Doing

- Modifying Prismic custom type schemas
- Touching `ThreejsSceneLayer`, `mapbox-3d-tiles`, tileset config, or geojson files
- Updating `<title>` / OG tags when the drawer opens — the map page retains its own SEO meta
- Removing the existing `ArticleSidebar` — it stays as the article list panel
- Adding GSAP to the drawer — Framer Motion only
- Restructuring `Map3DClient`'s internal state or camera setup

---

## Key Discoveries

- `Map3DClient.tsx:532–534` — `selectedArticle` and `selectedLocation` state live here. These stay in place; the URL param syncs them via a new effect.
- `Map3DClient.tsx:932–943` — A `useEffect` on `selectedLocation` fires a second `flyTo` (zoom:17, pitch:75, bearing:-30). The orbit `startOrbit()` should hook to `map.once('moveend')` **inside this effect**, not in the marker click handler, to avoid double-firing.
- `Map3DClient.tsx:525–526` — `useSearchParams` + `useRouter` both need to be in the same component for the URL param pattern to work. `useRouter` import needs to be added.
- `ArticleHero.tsx:47–48` — `useScroll({ target: sectionRef })` without `container` = viewport scroll. Fix: add optional `containerRef?: React.RefObject<HTMLElement>` prop; pass it as `container` to `useScroll`. The drawer's scroll div ref flows from `ArticleDrawer` → `ArticleDrawerContent` → `ArticleHero`.
- `ArticleSidebar.tsx:92` — Absolute-positioned inside map container. `ArticleDrawer` must be `position: fixed` to escape the container's `overflow: hidden`.
- `MapMarkers.tsx:84–86` — The existing `onMarkerClick` callback needs to call `openDrawer(location.uid)` instead of `handleLocationSelect`. No other changes to `MapMarkers`.
- `app/[lang]/map/page.tsx` — Server component, no Suspense. Next.js App Router requires a `<Suspense>` boundary for components using `useSearchParams`. Add `<Suspense fallback={null}>` around `<Map3DClient>`.

---

## Phase 1: Suspense boundary + URL param wiring

### Overview
Establish `?article=slug` as the source of truth. Everything else derives from it.

### 1.1 — `app/[lang]/map/page.tsx`

Add `<Suspense>` wrapper around `<Map3DClient>`:

```tsx
import { Suspense } from "react";

// In the return:
return (
  <Suspense fallback={null}>
    <Map3DClient articles={articles} lang={lang as SimpleLocale} />
  </Suspense>
);
```

### 1.2 — `components/map/Map3DClient.tsx`

**Add imports:**
```ts
import { useSearchParams, useRouter, usePathname } from "next/navigation";
```

**Add router + pathname hooks** (alongside existing `searchParams`):
```ts
const router = useRouter();
const pathname = usePathname();
const articleSlug = searchParams.get("article"); // derived from URL
```

**Add openDrawer / closeDrawer callbacks:**
```ts
const openDrawer = useCallback((slug: string) => {
    router.push(`${pathname}?article=${slug}`, { scroll: false });
}, [router, pathname]);

const closeDrawer = useCallback(() => {
    router.push(pathname, { scroll: false });
}, [router, pathname]);
```

**Add sync effect** — URL param → selectedArticle/selectedLocation state:
```ts
useEffect(() => {
    if (!articleSlug) {
        // Drawer closed — clear selection
        setSelectedArticle(null);
        setSelectedLocation(null);
        return;
    }
    // Sync selected state from URL param
    const article = articles.find(a => a.uid === articleSlug);
    if (article) {
        setSelectedArticle(article);
        const location = locations.find(loc => loc.id === article.id);
        if (location) setSelectedLocation(location);
    }
}, [articleSlug, articles, locations]);
```

**Keep `handleSelectArticle` and `handleLocationSelect`** — but change them to call `openDrawer` instead of `setSelectedArticle` directly:
```ts
// handleLocationSelect: replace the setSelectedArticle/setSelectedLocation lines with:
openDrawer(location.uid);

// handleSelectArticle: replace with:
openDrawer(article.uid!);
```

> **Why:** `openDrawer` pushes to URL → sync effect fires → state updates. URL stays as single source of truth.

**Remove the `selectedLocation` useEffect flyTo** (lines 932–943) — it will be replaced in Phase 5 with orbit-aware camera behavior.

Wait — **do not remove it yet.** Leave the existing `selectedLocation` flyTo effect in place during Phase 1. Phase 5 augments it. Phase 1 is purely URL plumbing.

### Success Criteria — Phase 1

#### Automated:
- [x] `npm run build` passes with no TypeScript errors
- [x] `npm run lint` passes (no new errors introduced)

#### Manual:
- [ ] Clicking a marker updates the URL to `?article=[slug]` without page navigation
- [ ] Clicking the sidebar list item updates URL to `?article=[slug]`
- [ ] Browser back returns to clean URL
- [ ] Typing `?article=pozachurince` in the URL bar (on load) correctly sets `selectedArticle` and `selectedLocation`
- [ ] Map marker highlight still works (yellow border on selected)

---

## Phase 2: ArticleDrawer shell

### Overview
New `components/map/ArticleDrawer.tsx` — the animated container. No article content yet; renders `{slug}` as placeholder text for testing.

### 2.1 — `components/map/ArticleDrawer.tsx` (new file)

```tsx
'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface ArticleDrawerProps {
    slug: string | null;
    lang: string;
    onClose: () => void;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

export const ArticleDrawer: React.FC<ArticleDrawerProps> = ({ slug, lang, onClose }) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    // Escape key closes drawer
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const handleDragEnd = (_: unknown, info: { offset: { y: number } }) => {
        if (info.offset.y > 100) onClose();
    };

    return (
        <AnimatePresence>
            {slug && (
                <>
                    {/* Scrim */}
                    <motion.div
                        className="fixed inset-0 bg-black/40 z-40"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={SPRING}
                        onClick={onClose}
                    />

                    {/* Desktop: right slide */}
                    <motion.div
                        className="fixed right-0 top-0 h-full w-1/2 z-50 bg-[#f5f0e8] overflow-y-auto hidden md:block"
                        ref={scrollRef as React.RefObject<HTMLDivElement>}
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={SPRING}
                    >
                        {/* Close button */}
                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-black/10 hover:bg-black/20 transition-colors"
                            aria-label="Close"
                        >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        </button>
                        {/* Content placeholder — replaced in Phase 3 */}
                        <div className="p-8 pt-16 text-black">Article: {slug}</div>
                    </motion.div>

                    {/* Mobile: bottom sheet */}
                    <motion.div
                        className="fixed bottom-0 left-0 w-full h-[65vh] z-50 bg-[#f5f0e8] rounded-t-2xl overflow-y-auto md:hidden"
                        drag="y"
                        dragConstraints={{ top: 0 }}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING}
                    >
                        {/* Drag handle */}
                        <div
                            className="flex justify-center pt-3 pb-2 flex-shrink-0"
                            style={{ touchAction: 'none' }}
                        >
                            <div className="w-12 h-1 bg-gray-400/50 rounded-full" />
                        </div>
                        {/* Content placeholder — replaced in Phase 3 */}
                        <div className="p-6 text-black">Article: {slug}</div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default ArticleDrawer;
```

### 2.2 — Render `ArticleDrawer` in `Map3DClient.tsx`

Add import:
```ts
import ArticleDrawer from './ArticleDrawer';
```

In the JSX return, add after the closing `</div>` of the map container (i.e., as a sibling, both inside the outermost wrapper div):
```tsx
<ArticleDrawer
    slug={articleSlug}
    lang={lang}
    onClose={closeDrawer}
/>
```

> **Why outside map container:** `ArticleDrawer` is `position: fixed` so it escapes any `overflow: hidden` parent. Placing it as a sibling is cleaner and avoids z-index stacking context issues.

### Success Criteria — Phase 2

#### Automated:
- [x] `npm run build` passes
- [x] `npm run lint` passes (no new errors)

#### Manual:
- [ ] Clicking a marker → drawer slides in from right (desktop), rises from bottom (mobile)
- [ ] Spring physics feel — snappy, not linear
- [ ] Scrim appears behind drawer, clicking it closes the drawer
- [ ] Escape key closes the drawer
- [ ] Swipe down on mobile closes the drawer (drag > 100px)
- [ ] Map remains pannable and zoomable with drawer open (click on map area behind scrim via scrim's `onClick` only fires on scrim, not map)
- [ ] Browser back closes drawer (URL → no `?article` param)

---

## Phase 3: ArticleDrawerContent

### Overview
New `components/map/ArticleDrawerContent.tsx` — fetches article from Prismic, renders `ArticleHero` (with drawer-scoped parallax) + `SliceZone`. Handles loading and 404 states.

### 3.1 — Modify `ArticleHero.tsx`

Add optional `containerRef` prop so `useScroll` can target the drawer's scroll div:

```tsx
interface ArticleHeroProps {
    data: ArticlePostDocumentData;
    locale: SimpleLocale;
    containerRef?: React.RefObject<HTMLElement>;  // ← new
}

// In the component body, change:
const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
    container: containerRef,  // ← new: uses drawer scroll container when provided
});
```

> **Why:** `useScroll` without `container` defaults to the viewport (window scroll). Inside the drawer's `overflow-y-auto` div, the scroll is contained. Passing the drawer's div ref as `container` makes the parallax respond to drawer scroll, not page scroll.

### 3.2 — `components/map/ArticleDrawerContent.tsx` (new file)

```tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { SliceZone } from '@prismicio/react';
import { createClient } from '@/prismicio';
import { components } from '@/slices';
import { getFullLocale, SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from '@/components/ArticleHero';

interface ArticleDrawerContentProps {
    slug: string;
    lang: SimpleLocale;
    scrollContainerRef: React.RefObject<HTMLElement>;
}

type FetchState =
    | { status: 'loading' }
    | { status: 'success'; article: ArticlePostDocument }
    | { status: 'notfound' }
    | { status: 'error' };

const GraphPaperSkeleton = () => (
    <div
        className="w-full h-full min-h-[80vh]"
        style={{
            backgroundImage: `
                linear-gradient(to right, rgba(180,160,120,0.15) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(180,160,120,0.15) 1px, transparent 1px)
            `,
            backgroundSize: '24px 24px',
            backgroundColor: '#f5f0e8',
        }}
    />
);

const NotFoundState = () => (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-8 text-center">
        <p className="font-bamba-bold text-4xl text-[var(--color-pink)] mb-4">404</p>
        <p className="font-averia-serif-libre text-lg text-gray-600 italic">
            This story could not be found.
        </p>
    </div>
);

export const ArticleDrawerContent: React.FC<ArticleDrawerContentProps> = ({
    slug,
    lang,
    scrollContainerRef,
}) => {
    const [fetchState, setFetchState] = useState<FetchState>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        setFetchState({ status: 'loading' });

        (async () => {
            try {
                const client = createClient();
                const fullLocale = getFullLocale(lang);
                const article = await client.getByUID('article_post', slug, { lang: fullLocale });
                if (!cancelled) setFetchState({ status: 'success', article: article as ArticlePostDocument });
            } catch (e: unknown) {
                if (cancelled) return;
                // Prismic throws on 404
                if (e && typeof e === 'object' && 'type' in e && e.type === 'NotFound') {
                    setFetchState({ status: 'notfound' });
                } else {
                    setFetchState({ status: 'error' });
                }
            }
        })();

        return () => { cancelled = true; };
    }, [slug, lang]);

    if (fetchState.status === 'loading') return <GraphPaperSkeleton />;
    if (fetchState.status === 'notfound') return <NotFoundState />;
    if (fetchState.status === 'error') return <NotFoundState />;

    const { article } = fetchState;

    return (
        <div>
            <ArticleHero
                data={article.data}
                locale={lang}
                containerRef={scrollContainerRef}
            />
            <SliceZone
                slices={article.data.slices}
                components={components}
            />
        </div>
    );
};

export default ArticleDrawerContent;
```

### 3.3 — Update `ArticleDrawer.tsx` to use `ArticleDrawerContent`

Pass `scrollRef` down, replace placeholder content:

```tsx
import ArticleDrawerContent from './ArticleDrawerContent';
import type { SimpleLocale } from '@/i18n';

// Update props type:
interface ArticleDrawerProps {
    slug: string | null;
    lang: SimpleLocale;
    onClose: () => void;
}

// In desktop drawer motion.div — add ref={scrollRef as ...} and replace placeholder:
<motion.div
    ref={scrollRef as React.RefObject<HTMLDivElement>}
    // ... same motion props
>
    <button onClick={onClose} /* ... close button */ />
    {slug && (
        <ArticleDrawerContent
            slug={slug}
            lang={lang}
            scrollContainerRef={scrollRef as React.RefObject<HTMLElement>}
        />
    )}
</motion.div>

// In mobile drawer — same: add ref and ArticleDrawerContent
```

> **Note:** Both desktop and mobile drawers need their own `scrollRef` since they're separate DOM elements. Use `desktopScrollRef` and `mobileScrollRef` respectively, each passed to their `ArticleDrawerContent`.

### Success Criteria — Phase 3

#### Automated:
- [x] `npm run build` passes (no TS errors on the new optional `containerRef` prop in ArticleHero)
- [x] `npm run lint` passes (no new errors)

#### Manual:
- [ ] Opening a valid article slug → graph paper skeleton briefly visible, then article content loads
- [ ] `ArticleHero` renders with full hero image, title, credits
- [ ] Parallax animates when scrolling within the drawer (title, credits move at different rates)
- [ ] `SliceZone` content renders below the hero
- [ ] Invalid/nonexistent slug → elegant 404 message, drawer stays open
- [ ] Switching articles (clicking a different marker while drawer is open) → loading skeleton briefly shown, new article content loads, drawer stays open without closing/reopening

---

## Phase 4: Camera orbit behavior

### Overview
Additive `requestAnimationFrame` orbit loop in `Map3DClient.tsx`. Saves pre-open camera state, starts orbit after `flyTo` completes, pauses on user interaction, stops on close.

### 4.1 — Add orbit refs to `Map3DClient.tsx`

```ts
const orbitRef = useRef<number | null>(null);
const orbitPausedRef = useRef(false);
const preOpenCameraRef = useRef<{
    zoom: number;
    bearing: number;
    pitch: number;
    center: mapboxgl.LngLatLike;
} | null>(null);
```

### 4.2 — Add orbit functions (inside the component, before return)

```ts
const stopOrbit = useCallback(() => {
    if (orbitRef.current) {
        cancelAnimationFrame(orbitRef.current);
        orbitRef.current = null;
    }
}, []);

const startOrbit = useCallback(() => {
    stopOrbit();
    orbitPausedRef.current = false;
    const frame = () => {
        if (!map.current || orbitPausedRef.current) return;
        map.current.setBearing(map.current.getBearing() + 0.05);
        orbitRef.current = requestAnimationFrame(frame);
    };
    orbitRef.current = requestAnimationFrame(frame);
}, [stopOrbit]);
```

### 4.3 — Register user interaction pause listeners in map init effect

Inside the `map.current.on('load', ...)` callback:
```ts
map.current.on('mousedown', () => { orbitPausedRef.current = true; });
map.current.on('touchstart', () => { orbitPausedRef.current = true; });
map.current.on('mouseup', () => {
    // Resume orbit only if drawer is open
    if (searchParams.get('article')) {
        orbitPausedRef.current = false;
    }
});
map.current.on('touchend', () => {
    if (searchParams.get('article')) {
        orbitPausedRef.current = false;
    }
});
```

> **Problem with `searchParams` in event handler:** `searchParams` is not accessible by reference inside a closure registered in `useEffect` (stale closure). Use a `isDrawerOpenRef` to track this:

```ts
const isDrawerOpenRef = useRef(false);

// Keep it in sync:
useEffect(() => {
    isDrawerOpenRef.current = !!articleSlug;
}, [articleSlug]);

// Event handlers:
map.current.on('mouseup', () => {
    if (isDrawerOpenRef.current) orbitPausedRef.current = false;
});
```

### 4.4 — Modify the `selectedLocation` effect to save state + start orbit

Replace the existing `selectedLocation` flyTo effect (`Map3DClient.tsx:932–943`) with:

```ts
useEffect(() => {
    if (!map.current || !selectedLocation) return;

    // Save pre-open camera state (first time, or on article switch)
    if (!preOpenCameraRef.current || articleSlug !== prevArticleSlugRef.current) {
        preOpenCameraRef.current = {
            zoom: map.current.getZoom(),
            bearing: map.current.getBearing(),
            pitch: map.current.getPitch(),
            center: map.current.getCenter(),
        };
    }

    stopOrbit();

    map.current.flyTo({
        center: selectedLocation.coordinates,
        zoom: 17,
        pitch: 75,
        bearing: -30,
        duration: 1500,
    });

    // Start orbit after camera finishes flying
    map.current.once('moveend', () => {
        if (isDrawerOpenRef.current) {
            startOrbit();
        }
    });
}, [selectedLocation]);
```

> **Note:** `prevArticleSlugRef` tracks the previous slug to detect article switches:
```ts
const prevArticleSlugRef = useRef<string | null>(null);
useEffect(() => {
    prevArticleSlugRef.current = articleSlug;
}, [articleSlug]);
```

### 4.5 — Stop orbit + restore camera on drawer close

Modify `closeDrawer` callback:
```ts
const closeDrawer = useCallback(() => {
    stopOrbit();
    // Restore pre-open camera state
    if (map.current && preOpenCameraRef.current) {
        map.current.flyTo({
            ...preOpenCameraRef.current,
            duration: 1500,
        });
        preOpenCameraRef.current = null;
    }
    router.push(pathname, { scroll: false });
}, [router, pathname, stopOrbit]);
```

### Success Criteria — Phase 4

#### Automated:
- [x] `npm run build` passes
- [x] `npm run lint` passes (no new errors)

#### Manual:
- [ ] Opening an article → map flies to location, then begins slow orbital rotation
- [ ] Orbital rotation is smooth, cinematic (not aggressive/fast)
- [ ] Clicking the map (pan, zoom) immediately pauses orbit
- [ ] Releasing mouse/touch resumes orbit
- [ ] Closing drawer → orbit stops, map flies back to pre-open camera state
- [ ] Switching articles (drawer stays open) → orbit stops, map re-flies to new location, orbit restarts
- [ ] No console errors related to `requestAnimationFrame` leaks after drawer close

---

## Phase 5: Wire click handlers end-to-end

### Overview
Update `ArticleListItem` and `ArticleSidebar` to use `openDrawer` instead of TransitionLink navigation.

### 5.1 — `components/map/ArticleListItem.tsx`

Add `onOpenDrawer` prop. Replace the `TransitionLink` "Read Article →" with a button:

```tsx
interface ArticleListItemProps {
    article: ArticlePostDocument;
    isSelected: boolean;
    onSelect: (article: ArticlePostDocument) => void;
    onOpenDrawer: (slug: string) => void;  // ← new
    scrollContainer: React.RefObject<HTMLDivElement | null>;
    isMinimized: boolean;
    articleUrl: string;  // kept for fallback
}

// Replace TransitionLink block:
{enabled ? (
    <button
        onClick={() => onOpenDrawer(article.uid!)}
        className="font-poppins inline-block bg-yellow-500/90 hover:bg-yellow-500 text-black font-semibold px-3 py-1 rounded-lg text-xs transition-all duration-200 w-full text-center shadow-lg hover:shadow-yellow-500/30 mt-1.5 md:mt-2"
    >
        Read Article →
    </button>
) : (
    // "Coming Soon" div unchanged
)}
```

### 5.2 — `components/map/ArticleSidebar.tsx`

Add `onOpenDrawer` prop, thread it to `ArticleListItem`:

```tsx
interface ArticleSidebarProps {
    articles: ArticlePostDocument[];
    selectedArticle: ArticlePostDocument | null;
    onSelectArticle: (article: ArticlePostDocument) => void;
    onOpenDrawer: (slug: string) => void;  // ← new
    onMapInteraction: (enabled: boolean) => void;
    onClearSelection: () => void;
    lang: SimpleLocale;
}

// In ArticleListItem render:
<ArticleListItem
    key={article.id}
    article={article}
    isSelected={selectedArticle?.id === article.id}
    onSelect={handleSelectArticle}
    onOpenDrawer={onOpenDrawer}  // ← pass through
    scrollContainer={scrollContainer}
    isMinimized={isMinimized}
    articleUrl={`/${lang}/${section}/${article.uid}`}
/>
```

### 5.3 — `components/map/Map3DClient.tsx`

Pass `openDrawer` to `ArticleSidebar`:

```tsx
<ArticleSidebar
    articles={articles}
    selectedArticle={selectedArticle}
    onSelectArticle={handleSelectArticle}
    onOpenDrawer={openDrawer}  // ← new
    onMapInteraction={handleMapInteraction}
    onClearSelection={handleClearSelection}
    lang={lang}
/>
```

And update `handleLocationSelect` to use `openDrawer`:
```ts
const handleLocationSelect = useCallback((location: LocationData) => {
    openDrawer(location.uid);
    // flyTo is now handled by the selectedLocation effect (Phase 4)
    // No direct flyTo here — URL param sync effect handles state
}, [openDrawer]);
```

### Success Criteria — Phase 5

#### Automated:
- [x] `npm run build` passes with no TypeScript errors
- [x] `npm run lint` passes (no new errors)

#### Manual:
- [ ] Clicking a sidebar list item → "Read Article →" opens drawer (not page navigation)
- [ ] Clicking a map marker → drawer opens with correct article
- [ ] Sidebar item highlight (yellow border) correctly shows the open article
- [ ] Clearing selection (minimize sidebar) closes the drawer
- [ ] All items in Done list from CONTEXT-ISSUES/NAT-8 pass

---

## Files Changed Summary

| File | Type | Change |
|---|---|---|
| `app/[lang]/map/page.tsx` | Modify | Add `<Suspense>` wrapper |
| `components/map/Map3DClient.tsx` | Modify | `useRouter`, `openDrawer`/`closeDrawer`, sync effect, orbit refs, start/stop orbit |
| `components/map/ArticleDrawer.tsx` | New | Framer Motion drawer shell, desktop + mobile |
| `components/map/ArticleDrawerContent.tsx` | New | Prismic fetch, ArticleHero + SliceZone, skeleton, 404 |
| `components/map/ArticleSidebar.tsx` | Modify | Add `onOpenDrawer` prop, thread to `ArticleListItem` |
| `components/map/ArticleListItem.tsx` | Modify | Add `onOpenDrawer` prop, replace `TransitionLink` with button |
| `components/ArticleHero.tsx` | Modify | Add optional `containerRef` prop to `useScroll` |

---

## Z-index reference

| Layer | z-index |
|---|---|
| Map (Mapbox canvas) | 0 |
| Map markers | 10 |
| ArticleSidebar | 10000 (existing) |
| Scrim/overlay | 40 |
| ArticleDrawer | 50 |
| Navbar | 60 |

> Note: `ArticleSidebar` currently uses `z-[10000]`. The drawer and scrim use lower values because they are `position: fixed` and create their own stacking context. The Navbar (if present on the map page) should render above everything.

---

## Known Limitations

1. **`Sequence` slice inside drawer** — The `Sequence` slice calls `lenis.stop()` and locks `document.body.style.overflow`. If an article's SliceZone contains a `Sequence` slice, it could interfere with drawer scroll. In practice, map articles don't use `Sequence` slices (those are homepage-only).

2. **`ArticleNavigation` component** — The full article page renders `ArticleNavigation` (prev/next article links). This is intentionally excluded from the drawer — the drawer does not render `ArticleNavigation`.

3. **`ScrollProgressBar`** — Excluded from drawer rendering. The drawer has its own scroll, but the progress bar is a full-page decoration.

4. **Mobile `isDrawerOpenRef` resume on touchend** — On some mobile browsers, `touchend` doesn't always fire. Orbit may not resume after user releases their finger. This is acceptable for MVP.
