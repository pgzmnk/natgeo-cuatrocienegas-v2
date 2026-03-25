# CONTEXT-NAT-53 — MapOverview: article click should open in /map drawer

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-53 only. Do not touch anything outside this scope.

---

## Goal

Currently, clicking on an article card in the `MapOverview` slice opens the **standalone article page** (e.g. `/en/articles/[slug]`). It should instead open the article inside the `/map` page's drawer — the same behaviour as clicking "Open" in the map footer.

---

## Current behaviour

Article cards in `slices/MapOverview/index.tsx` link directly to `/[lang]/articles/[slug]` (or similar). This navigates away from the current page to a standalone article view.

---

## Desired behaviour

Clicking an article card should navigate to `/[lang]/map?article=[slug]` (or whatever query param the map page uses to open an article in the drawer), opening that article inside the map's `ArticleDrawer`.

---

## How the map drawer link works

The map footer already implements this pattern. Before implementing:

1. Read `slices/FooterMap/index.tsx` (or similar) to find the exact URL/query param used to deep-link into an article drawer from outside the map
2. Read `components/map/Map3DClient.tsx` to confirm how `useSearchParams` reads the article slug to open the drawer on load

Match that exact pattern in the `MapOverview` article click handler.

---

## Implementation

**File:** `slices/MapOverview/index.tsx`

Replace the article card's navigation target from the standalone article URL to the map deep-link URL. Use the `TransitionLink` component (or `router.push`) with the map URL + query param.

---

## What NOT to touch

- `Map3DClient.tsx` internal state structure — read it to understand the query param, but do not modify it
- `animations/SmoothScrolling.tsx`
- Any other slice components
- Prismic schemas

---

## Verification

- [ ] Clicking an article card in MapOverview navigates to `/[lang]/map` with the article drawer open for that article
- [ ] The behaviour matches clicking the article link in the map footer
- [ ] Standalone article pages (`/[lang]/articles/[slug]`) are still accessible via direct URL
- [ ] `/es/` locale — links use the correct localised map URL segment
- [ ] `npm run build` passes with no TypeScript errors
