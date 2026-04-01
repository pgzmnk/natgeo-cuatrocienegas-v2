# CONTEXT-NAT-55 — Mobile Map Performance & Loading Strategy

> Read CONTEXT.md before this file.
> This file scopes the work for mobile map performance stabilization.

---

## Goal

Reduce memory, CPU, and network pressure on the `/map` page on mobile devices. The page currently crashes or becomes unresponsive on low-end phones due to concurrent heavy work across 3D tiles, dual-mounted drawer content, and unoptimized images.

---

## Root Causes Identified

1. **Dual drawer mount** — `ArticleDrawer.tsx:312-334` mounts both desktop and mobile `ArticleDrawerContent` simultaneously (hidden via CSS `hidden md:block` / `md:hidden`). Both fetch Prismic + Webflow data, execute scripts, and render rich HTML.

2. **Max-quality 3D tiles on all devices** — `Map3DClient.tsx:305-311` uses `errorTarget: 0` and `maxDepth: 25` regardless of device capability. All non-hidden tilesets load upfront in a single loop (`Map3DClient.tsx:322-406`).

3. **Orbit animation runs forever** — `Map3DClient.tsx:807-816` is a bare `requestAnimationFrame` loop with no timeout, no mobile gating, no FPS throttle.

4. **Oversized card images** — `LandingPanelArticles.tsx:60` requests `w: 720` images for cards rendered at ~100-160px wide. Uses plain `<img>` with no lazy loading.

5. **No device detection wired up** — `hooks/usePerformanceDetection.ts` exists and detects `deviceMemory`, `hardwareConcurrency`, and `prefers-reduced-motion`, but is **not imported anywhere** in the component tree.

6. **No connection-aware quality switching** — Only `ArticleDrawerContent.tsx:243-282` checks connection quality (for gallery iframe deferral). The 3D tile loader and image pipeline have no connection awareness.

---

## Implementation Checklist (by file, priority order)

### P0-A: Wire up `usePerformanceDetection` + add connection detection

**File: `hooks/usePerformanceDetection.ts`**
- Add `saveData`, `effectiveType`, and `downlink` to the detection output
- Add `isMobile` detection (viewport width < 768 or `ontouchstart` in window)
- Add `isSlowConnection` boolean: `saveData || effectiveType includes '2g'/'3g' || downlink < 1.5`
- Export a combined `performanceTier: 'high' | 'medium' | 'low'` for easy consumption

**Expected impact:** Foundation for all other changes. No direct perf gain alone.

### P0-B: Mount only one drawer content branch

**File: `components/map/ArticleDrawer.tsx`**
- Lines 312-334: Instead of creating both `desktopContent` and `mobileContent` with separate `ArticleDrawerContent` instances, render a single `ArticleDrawerContent` and pass it to whichever drawer shell (desktop or mobile) is visible
- Use a `useMediaQuery` or `window.innerWidth` check (or the existing `useWindowSize` hook at `hooks/useWindowSize.ts`) to determine which shell to render content in
- Keep both drawer *shells* (the motion.div wrappers) for layout/animation purposes — only deduplicate the `ArticleDrawerContent` child

**Expected impact:** ~50% reduction in article-open memory/network/CPU. Eliminates duplicate Prismic + Webflow fetches, duplicate script execution, duplicate DOM trees.

### P0-C: Mobile-specific 3D tile quality profile

**File: `components/map/Map3DClient.tsx`**
- Lines 305-311: Make `displayParams` conditional on device capability:
  ```
  Mobile/low-end:  { errorTarget: 6, maxDepth: 14 }
  Medium:          { errorTarget: 2, maxDepth: 20 }
  Desktop/high:    { errorTarget: 0, maxDepth: 25 } (current)
  ```
- Import `usePerformanceDetection` (or pass tier as prop since Map3DClient is already complex)
- On mobile, only load the selected article's tileset initially; defer others until idle or user navigates to them. Currently line 322: `for (const config of tilesets)` loads all. Gate with: if mobile && tileset not selected → skip, add later on demand.
- When hiding tilesets (`line 1201: group.visible = false`), also call `tileset.dispose()` or equivalent to free GPU memory on mobile.

**Expected impact:** 60-80% reduction in initial GPU memory and tile download bandwidth on mobile.

### P0-D: Stop orbit animation after 10 seconds

**File: `components/map/Map3DClient.tsx`**
- Lines 807-816: Add a timeout to auto-stop orbit after 10 seconds:
  ```typescript
  const startOrbit = useCallback(() => {
      stopOrbit();
      orbitPausedRef.current = false;
      const startTime = Date.now();
      const frame = () => {
          if (!map.current || orbitPausedRef.current) return;
          if (Date.now() - startTime > 10_000) { stopOrbit(); return; }
          map.current.setBearing(map.current.getBearing() + 0.1);
          orbitRef.current = requestAnimationFrame(frame);
      };
      orbitRef.current = requestAnimationFrame(frame);
  }, [stopOrbit]);
  ```

**Expected impact:** Frees CPU after 10s idle. On mobile, this prevents the rAF loop from competing with tile loading and drawer rendering.

### P1-A: Stop double-fetching article data

**File: `components/map/ArticleDrawerContent.tsx`**
- Lines 176-181: Add request deduplication keyed by `slug+lang`. Use a module-level `Map<string, Promise>` cache so reopening the same article doesn't re-fetch.
- The `articles` prop already contains Prismic data for all articles — use it for immediate title/hero rendering while Webflow HTML loads in the background.

**Expected impact:** Eliminates redundant network requests when user re-opens same article. Faster perceived load.

### P1-B: Replace `<img>` with `next/image` in article cards

**File: `components/map/LandingPanelArticles.tsx`**
- Line 60: Change `asImageSrc(article.data.article_main_image, { w: 720 })` to `{ w: 320 }` (cards render at ~100-160px, 2x is 320)
- Lines 98-109: Replace `<img>` with `next/image` using `sizes="160px"` and `fill` layout inside the aspect-ratio container
- Add `loading="lazy"` (default for next/image but explicit is good)

**Expected impact:** ~75% reduction in image payload per card (720px → 320px). Lazy loading defers off-screen cards.

### P1-C: Post-process Webflow HTML images

**File: `components/map/ArticleDrawerContent.tsx`**
- After setting innerHTML (around line 289), walk the DOM for `<img>` tags in the webflow richtext container
- Add `loading="lazy"`, `decoding="async"` to each
- If image src is from a CDN that supports width params (e.g. Webflow's `uploads-ssl.webflow.com`), append `?w=768` or similar to cap download size

**Expected impact:** Defers offscreen images in long articles. Reduces image payload from Webflow content.

### P1-D: Device detection utility function (for non-React contexts)

**File: `hooks/usePerformanceDetection.ts`**
- Export a standalone `getPerformanceTier()` function (not a hook) that can be called from the Map3DClient's `add3DTilesLayers` callback or other non-component contexts
- Detection logic:
  ```typescript
  export function getPerformanceTier(): 'high' | 'medium' | 'low' {
      if (typeof window === 'undefined') return 'high';
      const nav = navigator as any;
      const memory = nav.deviceMemory;
      const cores = nav.hardwareConcurrency;
      const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
      const saveData = conn?.saveData;
      const effectiveType = conn?.effectiveType || '';
      const downlink = conn?.downlink;
      const isMobile = window.innerWidth < 768 || 'ontouchstart' in window;
      
      if (saveData || effectiveType.includes('2g') || (memory && memory <= 2)) return 'low';
      if (isMobile || effectiveType.includes('3g') || (memory && memory <= 4) || (cores && cores <= 4) || (downlink && downlink < 1.5)) return 'medium';
      return 'high';
  }
  ```

**Expected impact:** Enables Map3DClient to adjust quality without needing React hook plumbing in the deeply nested 3D init callback.

### P2-A: Throttle orbit FPS on mobile

**File: `components/map/Map3DClient.tsx`**
- If orbit is kept beyond 10s for any reason, cap frame rate to ~20fps on mobile (skip frames via timestamp check)

### P2-B: Cap renderer pixelRatio on mobile

**File: `components/map/Map3DClient.tsx`**
- At Map init (~line 1210), if mobile/low-end, set `map.current.setPixelRatio?.(1)` or configure the Three.js renderer with `Math.min(window.devicePixelRatio, 1.5)`

---

## Files Summary

| File | Changes | Priority |
|---|---|---|
| `hooks/usePerformanceDetection.ts` | Add connection detection, `getPerformanceTier()`, `isMobile` | P0 |
| `components/map/ArticleDrawer.tsx` | Single ArticleDrawerContent mount | P0 |
| `components/map/Map3DClient.tsx` | Tiered displayParams, progressive tileset loading, orbit timeout, pixelRatio cap | P0+P2 |
| `components/map/ArticleDrawerContent.tsx` | Request dedup cache, Webflow image post-processing | P1 |
| `components/map/LandingPanelArticles.tsx` | next/image, smaller image width | P1 |

---

## What NOT to touch

- `Map3DClient.tsx` internal state structure or ThreejsSceneLayer init (per CONTEXT.md)
- `animations/SmoothScrolling.tsx`
- Prismic custom type schemas
- `public/tilesets.json` structure
- Tileset clipping logic (lines 344-392)

---

## Verification

- [ ] Mobile: Map page loads without crashing on a mid-range phone
- [ ] Mobile: Opening an article drawer does NOT trigger duplicate network requests (check DevTools Network tab)
- [ ] Mobile: 3D tiles load at reduced quality (visible as slightly blockier geometry)
- [ ] Mobile: Only selected tileset loads initially; others load on navigation
- [ ] Mobile: Orbit animation stops after ~10 seconds
- [ ] Mobile: Article card images are ~320px wide (not 720px)
- [ ] Mobile: Webflow article images have `loading="lazy"` attribute
- [ ] Desktop: No visible quality regression (same displayParams as before)
- [ ] Desktop: Drawer behavior unchanged
- [ ] `npm run build` passes
