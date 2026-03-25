# CONTEXT-NAT-40 — Create flag to show all sites (3D models)

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-40 only. Do not touch anything outside this scope.

---

## What to build

Add a URL query parameter `?showAll=1` to the map page that bypasses the per-location tileset visibility filter and shows **all active (non-hidden) 3D models** from `public/tilesets.json` at once.

This flag is for developer/debugging use only — it will never be surfaced as a UI toggle. It is activated by manually appending `?showAll=1` to the map URL, e.g. `/en/map?showAll=1`.

---

## Current behaviour

`Map3DClient.tsx` has two key places that filter tileset visibility:

1. **On initial load** (`useEffect`, ~line 680): reads `/tilesets.json`, filters out entries where `hide === true`, builds the `tilesetsUi` list.
2. **On tile load** (`addTilesetsToScene`, ~line 302): for each config in `/tilesets.json`, skips entries where `config.hide === true`, loads the rest into the Three.js scene.
3. **On location selection** (~line 1144–1147): calls `getTilesetIdsForSelectedLocation(selectedLocation, tilesets)` to get which tileset IDs should be visible, then shows/hides each tileset accordingly.

The `showAll` flag targets step 3 only. Steps 1 and 2 are not changed — only non-hidden tilesets are ever loaded.

---

## Implementation

### 1. Read the `showAll` query param in `Map3DClient.tsx`

`Map3DClient` already uses `useSearchParams()` (line ~135). Add a derived boolean:

```ts
const showAll = searchParams.get('showAll') === '1';
```

### 2. Skip the per-location filter when `showAll=true`

In the `useEffect` that applies visibility on selected location change (~line 1144):

```ts
const tilesets = clippingDataRef.current.tilesets;
if (!tilesets.length) return;

if (showAll) {
    // Show all loaded (non-hidden) tilesets unconditionally
    tilesets.forEach(({ group }) => {
        group.visible = true;
    });
    return;
}

// Normal path: filter by selected location
const visibleIds = getTilesetIdsForSelectedLocation(selectedLocation, tilesets);
tilesets.forEach(({ id, group }) => {
    group.visible = visibleIds.has(id);
});
```

Also apply the same guard in the **initial visibility setup** block after tilesets load (~line 403–412):

```ts
if (showAll) {
    tilesetsLocal.forEach(({ group }) => { group.visible = true; });
} else {
    const visibleIds = getTilesetIdsForSelectedLocation(sel, tilesetsLocal);
    tilesetsLocal.forEach(({ id, group }) => {
        group.visible = visibleIds.has(id);
    });
}
```

### 3. No UI changes required

Do not add any button, checkbox, or indicator for this flag. It is invisible to end users.

---

## Files to modify

- `components/map/Map3DClient.tsx` — read `showAll` from search params, apply at two visibility-setting locations

## Files NOT to touch

- `public/tilesets.json` — do not change `hide` fields
- `public/map-points.geojson`, `public/map-road.geojson` — do not modify
- Any slice or animation file

---

## Done looks like

- [ ] Navigating to `/en/map?showAll=1` renders all non-hidden tilesets at once (all entries in tilesets.json where `hide !== true`)
- [ ] Without `?showAll=1`, behaviour is exactly unchanged — only the selected location's tileset is shown
- [ ] No TypeScript errors
- [ ] No console errors
- [ ] Does not affect any other page or route
