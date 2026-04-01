---
date: 2026-04-01T07:40:53-05:00
researcher: pg
git_commit: 0b8ef0b
branch: feat/mobileperformance
repository: natgeo-cuatrocienegas-v2
topic: "Mobile Performance — Non-Map Changes (Drawer, Images, Fetch Cache)"
tags: [implementation, mobile-performance, ArticleDrawer, ArticleDrawerContent, LandingPanelArticles, usePerformanceDetection]
status: complete
last_updated: 2026-04-01
last_updated_by: pg
type: implementation_strategy
---

# Handoff: Mobile Performance — Non-Map Changes

## Background

A previous session implemented all items from `CONTEXT-ISSUES/NAT-55-mobile-map-perf-loading-strategy.md` in a single commit (`0b8ef0b` on `feat/mobileperformance`). That commit introduced an issue: poor map performance and the map scrolling across the page. The decision is to **start over on a fresh branch** and re-introduce changes incrementally. 

This handoff covers **only the non-Map3DClient changes** — the safe, isolated improvements to the drawer, images, and fetch layer. Map3DClient changes (tiered displayParams, showAll gating, orbit timeout, pixelRatio cap) will be introduced separately and are **excluded from this scope**.

## Task(s)

Re-implement the following on a fresh branch off `main`. All items were previously completed and verified (type-check + build passed), but need to be re-applied cleanly without the Map3DClient changes that caused regressions.

### 1. `hooks/usePerformanceDetection.ts` — Add `getPerformanceTier()` standalone function [TO RE-IMPLEMENT]

Add a non-hook `getPerformanceTier()` function exported alongside the existing `usePerformanceDetection` hook. This function is needed by other components (and will eventually be used by Map3DClient separately).

**What to add** (above the existing `usePerformanceDetection` export):

- A `NavigatorConnection` interface: `{ saveData?: boolean; effectiveType?: string; downlink?: number }`
- A `PerformanceTier` type: `'high' | 'medium' | 'low'`
- A `getPerformanceTier()` function that:
  - Returns `'high'` on SSR (`typeof window === 'undefined'`)
  - Reads `navigator.deviceMemory`, `navigator.hardwareConcurrency`, and `navigator.connection` (with `mozConnection`/`webkitConnection` fallbacks)
  - Returns `'low'` if: `saveData === true` OR `effectiveType` includes `'2g'` OR `memory <= 2`
  - Returns `'medium'` if: `isMobile` (viewport < 768 or `'ontouchstart' in window`) OR `effectiveType` includes `'3g'` OR `memory <= 4` OR `cores <= 4`
  - Returns `'high'` otherwise

**Do NOT modify** the existing `usePerformanceDetection` hook body or its return type.

### 2. `components/map/ArticleDrawer.tsx` — Single ArticleDrawerContent mount [TO RE-IMPLEMENT]

**Problem**: Lines 312-334 mount two separate `ArticleDrawerContent` instances — one for desktop, one for mobile. Both are always in the DOM (hidden via CSS `hidden md:block` / `md:hidden`). Both independently fetch Prismic + Webflow data, execute scripts, and render full DOM trees.

**Fix**: 
- Add a `isMdUp` state initialized from `window.innerWidth >= 768` (default `true` for SSR)
- Add a `useEffect` that listens to `window.matchMedia('(min-width: 768px)')` change events and updates `isMdUp`
- Create a single `articleContent` variable with one `ArticleDrawerContent`, passing `activeScrollRef = isMdUp ? desktopScrollRef : mobileScrollRef`
- Set `desktopContent = isMdUp ? articleContent : children` and `mobileContent = isMdUp ? children : articleContent`
- Both drawer **shells** (the `motion.div` wrappers for desktop and mobile) remain — only the heavy `ArticleDrawerContent` child is deduplicated

**Key detail**: The `scrollContainerRef` prop must point to whichever shell is active (`desktopScrollRef` on desktop, `mobileScrollRef` on mobile) because ArticleDrawerContent uses it for scroll position management.

### 3. `components/map/ArticleDrawerContent.tsx` — Fetch dedup cache [TO RE-IMPLEMENT]

**Problem**: Every time an article drawer opens, `Promise.all([prismic fetch, webflow fetch])` fires. Reopening the same article re-fetches everything.

**Fix**: Add a module-level `Map<string, Promise<FetchResult>>` cache keyed by `"slug:lang"`.

- Define `type FetchResult = { article: ArticlePostDocument; wfRes: { html?: string; lightboxUrl?: string; videoUrl?: string } | null }`
- Define `function fetchArticleData(slug, lang)` that checks cache first, creates the Promise.all on miss, stores it, and removes on rejection
- Replace the inline `async () => { ... }` IIFE in the `useEffect` with a call to `fetchArticleData(slug, lang).then(...).catch(...)`

### 4. `components/map/ArticleDrawerContent.tsx` — Post-process Webflow HTML images [TO RE-IMPLEMENT]

**Location**: In the `useEffect` that sets `node.innerHTML = webflowHtml` (around the richtext injection logic).

**Fix**: After `node.innerHTML = webflowHtml`, before `activateEmbeddedScripts`:
```typescript
node.querySelectorAll('img').forEach((img) => {
    img.loading = 'lazy';
    img.decoding = 'async';
    const src = img.getAttribute('src') || '';
    if (src.includes('uploads-ssl.webflow.com') && !src.includes('?')) {
        img.setAttribute('src', `${src}?w=768`);
    }
});
```

### 5. `components/map/LandingPanelArticles.tsx` — Smaller images + lazy loading [TO RE-IMPLEMENT]

Two changes:
- Change `asImageSrc(article.data.article_main_image, { w: 720 })` to `{ w: 320 }` (cards render at ~100-160px, 2x retina = 320)
- Add `loading="lazy"` and `decoding="async"` attributes to the `<img>` tag

## Critical References

- `CONTEXT-ISSUES/NAT-55-mobile-map-perf-loading-strategy.md` — full plan with all items (including the excluded Map3DClient ones)
- `CONTEXT.md` — project architecture, what not to touch
- Reference commit `0b8ef0b` on `feat/mobileperformance` for the exact diffs if needed

## Recent changes

All changes are in commit `0b8ef0b` on `feat/mobileperformance`. That branch/commit should NOT be used directly — start fresh from `main`.

## Learnings

1. **Map3DClient changes are risky**: Changes to `showAll` state initialization, `displayParams`, orbit timing, and renderer pixelRatio in Map3DClient caused map scroll leakage and performance issues. These must be introduced and tested separately.
2. **ArticleDrawer dual-mount is the single biggest win**: The dual `ArticleDrawerContent` mount doubles all network requests, script execution, and DOM when any article drawer opens. Fixing this alone is ~50% of the mobile perf improvement.
3. **`images: { unoptimized: true }` in next.config.ts**: Image optimization is globally disabled, so `next/image` provides no CDN benefit over plain `<img>`. The value is in `loading="lazy"` and requesting smaller source images via Prismic's `w` param.
4. **`usePerformanceDetection` hook exists but was unused**: The hook at `hooks/usePerformanceDetection.ts` was never imported anywhere. The new `getPerformanceTier()` standalone function adds value even without the map changes.
5. **Webflow images from `uploads-ssl.webflow.com` support `?w=` query params** for width-capped delivery.

## Artifacts

- `CONTEXT-ISSUES/NAT-55-mobile-map-perf-loading-strategy.md` — full implementation plan (created this session)
- `thoughts/shared/handoffs/general/2026-04-01_07-40-53_mobile-perf-non-map-changes.md` — this handoff

## Action Items & Next Steps

1. **Create a new branch** off `main` (not off `feat/mobileperformance`)
2. **Implement items 1-5** from the Tasks section above, in order
3. **Run `npx tsc --noEmit` and `npm run build`** after all changes — both passed when these changes were last applied
4. **Test on mobile**: Open an article drawer and verify only one set of network requests fires (not two). Verify card images are 320px wide. Verify Webflow richtext images have `loading="lazy"`.
5. **Do NOT touch `Map3DClient.tsx`** in this pass — those changes (tiered displayParams, showAll gating, orbit timeout, pixelRatio cap) will be a separate PR after this lands cleanly

## Other Notes

- The `fetchCache` in ArticleDrawerContent is a module-level `Map` — it persists across component mounts but clears on page navigation (SPA route change remounts the module). Failed promises auto-evict so retries work.
- The `isMdUp` media query listener in ArticleDrawer matches the Tailwind `md:` breakpoint (768px). If Tailwind config ever changes this breakpoint, the JS check must be updated to match.
- The existing `shouldLoadGallery` / bandwidth-check logic in ArticleDrawerContent (for the Lightroom gallery iframe) is already well-implemented and should not be modified.
- Items that remain for a **separate Map3DClient PR**: tiered `displayParams` (errorTarget/maxDepth by tier), `showAll=false` on mobile (only show selected article's tileset), orbit auto-stop after 10s, pixelRatio cap on Three.js renderer.
