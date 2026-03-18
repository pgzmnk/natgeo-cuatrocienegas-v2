# CONTEXT-NAT-31 — Render 3D layer only for the selected item

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-31 only. Do not touch anything outside this scope.

---

## What to fix

Currently all 3D photogrammetry tilesets are loaded into a single `ThreejsSceneLayer` and rendered simultaneously. Every tileset's THREE.js `group` is visible at all times, regardless of which map marker the user has selected. This is wasteful (GPU renders N meshes when only 1 should be visible) and may cause visual clutter.

The fix: when a map marker / location is selected (`selectedLocation` is non-null), only the tileset whose `id` matches the selected location's `uid` (Prismic document UID) should be visible. All other tileset groups should be hidden. When no location is selected, all tileset groups should be hidden (default — the user has not pointed at anything yet).

---

## Architecture

### How 3D tilesets are loaded — `add3DTilesLayers` (`Map3DClient.tsx:164`)

```
add3DTilesLayers(map, callback)
  └─ fetches /tilesets.json
  └─ creates one ThreejsSceneLayer (id "3d-tiles-scene") added to the mapbox map
  └─ for each config in tilesets.json:
       └─ new Tileset(config.url) → loadedTileset.group (THREE.Object3D)
       └─ tilesetsLocal.push({ id: config.id, group, bounds })
  └─ on ready: callback({ scene, tilesets: tilesetsLocal, renderer })
```

The callback stores results in `clippingDataRef.current`:
```ts
clippingDataRef.current.tilesets = tilesetsLocal;
// tilesetsLocal: Array<{ id: string; group: THREE.Object3D; bounds: THREE.Box3 | null }>
```

### How location selection works

`selectedLocation: LocationData | null` — React state in `Map3DClient`.

`LocationData.uid` is the Prismic article UID (e.g. `"poza-churince"`).

Tileset IDs in `tilesets.json` are authored to match article UIDs by convention (e.g. `"poza-churince"`, `"becerra"`, `"pozasazules"`).

So the match is: `tileset.id === selectedLocation.uid`.

### Visibility control

THREE.js `Object3D` has a `visible` boolean. Setting `group.visible = false` prevents the group and all its children from being rendered. This is the correct and cheap way to hide/show a tileset without unloading it.

---

## Implementation

### Single useEffect — sync tileset visibility to `selectedLocation`

Add a `useEffect` in `Map3DClient` that fires whenever `selectedLocation` changes. It reads `clippingDataRef.current.tilesets` and sets visibility:

```ts
useEffect(() => {
    const tilesets = clippingDataRef.current.tilesets;
    if (!tilesets.length) return;

    tilesets.forEach(({ id, group }) => {
        group.visible = selectedLocation ? id === selectedLocation.uid : false;
    });
}, [selectedLocation]);
```

Place this effect near the other `selectedLocation`-dependent effects (around line 1012, after the camera fly-to effect).

### Edge case: tilesets not yet loaded when location is selected

`clippingDataRef.current.tilesets` is populated asynchronously (after `add3DTilesLayers` finishes loading all tiles). If the user navigates directly to a URL with an `?article=` param, `selectedLocation` is set before tilesets finish loading.

Fix: in the `add3DTilesLayers` callback (where `clippingDataRef.current.tilesets` is set), apply the same visibility logic immediately after assigning:

```ts
// Inside the callback, after:
clippingDataRef.current.tilesets = tilesetsLocal;

// Add:
const currentSelected = selectedLocationRef.current;
tilesetsLocal.forEach(({ id, group }) => {
    group.visible = currentSelected ? id === currentSelected.uid : false;
});
```

This requires a `selectedLocationRef` that stays in sync with `selectedLocation` state (similar to the existing `isDrawerOpenRef` pattern already in the file):

```ts
const selectedLocationRef = useRef<LocationData | null>(null);
useEffect(() => {
    selectedLocationRef.current = selectedLocation;
}, [selectedLocation]);
```

The ref must be defined before `add3DTilesLayers` is called in the map initialization `useEffect`.

### Do NOT change the clipping logic

The existing clipping box system (`clipBoxesById`, `clippingDataRef`, `applyClipping`, etc.) operates on the active tileset in debug mode. Leave it entirely untouched — it already operates per-tileset and is independent of `group.visible`.

---

## Files to modify

### `components/map/Map3DClient.tsx`

1. Add `selectedLocationRef`:
   ```ts
   const selectedLocationRef = useRef<LocationData | null>(null);
   useEffect(() => { selectedLocationRef.current = selectedLocation; }, [selectedLocation]);
   ```

2. Add visibility sync effect:
   ```ts
   useEffect(() => {
       const tilesets = clippingDataRef.current.tilesets;
       if (!tilesets.length) return;
       tilesets.forEach(({ id, group }) => {
           group.visible = selectedLocation ? id === selectedLocation.uid : false;
       });
   }, [selectedLocation]);
   ```

3. In the `add3DTilesLayers` callback body, after `clippingDataRef.current.tilesets = tilesetsLocal;`, apply initial visibility:
   ```ts
   const sel = selectedLocationRef.current;
   tilesetsLocal.forEach(({ id, group }) => {
       group.visible = sel ? id === sel.uid : false;
   });
   ```

---

## What NOT to touch

- `add3DTilesLayers` function signature or loading logic
- `clippingDataRef` clipping box system
- `ThreejsSceneLayer` initialization
- `tilesets.json` — do not change IDs or structure
- `customtypes/` — do not modify Prismic schemas
- `animations/SmoothScrolling.tsx` — do not modify

---

## Done looks like

- [ ] When no map marker is selected (fresh page load), no 3D tileset model is visible
- [ ] Clicking a map marker whose `uid` matches a tileset `id` (e.g. "poza-churince") shows only that tileset's 3D model
- [ ] All other tileset groups are hidden when one is selected
- [ ] Navigating directly to a URL with `?article=poza-churince` (or equivalent slug param) shows the correct tileset once tiles finish loading
- [ ] Closing the drawer / deselecting the marker hides all tileset groups
- [ ] Clipping box debug controls (debug mode only) continue to work correctly
- [ ] No TypeScript errors (`npx tsc --noEmit` clean)
- [ ] No console errors in dev
