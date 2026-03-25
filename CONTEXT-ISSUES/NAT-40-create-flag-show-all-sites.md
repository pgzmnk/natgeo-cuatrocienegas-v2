# CONTEXT-NAT-40 — Create flag to show all sites

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-40 only. Do not touch anything outside this scope.

---

## Goal

Add a URL query parameter `?showAll=1` to the map page that bypasses the per-location tileset visibility filter and shows **all active (non-hidden) 3D models** from `public/tilesets.json` at once.

**Purpose:** Developer/debugging use only. Never surfaced as a UI toggle to end users. Activated by manually appending `?showAll=1` to the map URL (e.g. `/en/map?showAll=1`).

---

## Current behaviour

`Map3DClient.tsx` calls `getTilesetIdsForSelectedLocation()` to show only the 3D model(s) associated with the currently selected article/location. All other tilesets are hidden.

---

## Desired behaviour when `?showAll=1` is active

Skip the `getTilesetIdsForSelectedLocation` filter entirely — render all tilesets where `hide !== true` in `tilesets.json`.

---

## Implementation

**File:** `components/map/Map3DClient.tsx`

- `useSearchParams()` is already used in this file — read `showAll` from it
- Apply at **two** visibility-setting locations:
  1. Initial load (after tilesets load)
  2. On selected location change
- When `showAll` is truthy: show all tilesets where `hide !== true`
- When `showAll` is falsy: keep the existing `getTilesetIdsForSelectedLocation()` logic unchanged

No UI element, indicator, or toggle is needed.

---

## What NOT to touch

- `public/tilesets.json` — do not modify any `hide` values
- `public/map-points.geojson`, `public/map-road.geojson`
- `ThreejsSceneLayer` initialisation
- Internal state structure of `Map3DClient.tsx`
- `animations/SmoothScrolling.tsx`
- Any slice components

---

## Verification

- [ ] `/en/map` — normal behaviour unchanged; only the selected location's tileset is visible
- [ ] `/en/map?showAll=1` — all tilesets with `hide !== true` in `tilesets.json` are visible simultaneously
- [ ] No new UI element appears in either case
- [ ] `npm run build` passes with no TypeScript errors
