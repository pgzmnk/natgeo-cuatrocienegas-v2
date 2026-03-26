# NAT-55 — Standalone 3D Tileset Viewer Page (`/3d`)

## What this is

A new route `/3d` that renders a single photogrammetry 3D tileset in a full-screen
Three.js scene with no Mapbox dependency. The tileset is selected via a query parameter.
The page is designed to be embedded as an `<iframe>` across the site or used as a
standalone viewer component.

---

## Route

`/3d?tileset=<id>`

- **Not language-scoped** — lives at `app/3d/page.tsx`, outside `app/[lang]/`
- No Prismic, no SliceZone, no i18n
- Query param `tileset` accepts any `id` value from `public/tilesets.json`
- If `tileset` is missing or unrecognised, show a simple fallback / blank state

---

## Tilesets

Config lives in `public/tilesets.json`. Each entry has:

| field | type | notes |
|---|---|---|
| `id` | string | used as the `tileset=` query param value |
| `url` | string | S3 path to the `tileset.json` for that model |
| `positionz` | number | vertical offset used to position the model |
| `clipBox` | object | normalised bounding box (0–1 per axis) for clipping |
| `clipYawDeg` | number | rotation (degrees) of clip volume around Z |
| `hide` | boolean | if true, skip this entry |

IDs present as of 2026-03-26:
`poza-churince`, `becerra`, `pozasazules`, `lagunachurince_misnomer`,
`playitas`, `kiko2_mezquites`, `kiko_both`, `lagunachurince_5dec2025`,
`playitas_5dec2025`

---

## Rendering library

Use **NASA Ames 3DTilesRendererJS** (`3d-tiles-renderer` npm package):
https://github.com/NASA-AMMOS/3DTilesRendererJS

Do **not** use the existing `mapbox-3d-tiles` package — that is Mapbox-specific and
not applicable here. The new page is a pure Three.js scene with no Mapbox.

Three.js is already a direct dependency (`"three": "^0.181.2"`).

---

## Scene design

### Ground mesh
- A large flat circular/plane mesh centred below the tileset
- Material: white, with a radial gradient fade to transparent at the edges (can use a
  `MeshBasicMaterial` with a canvas-generated radial gradient texture, or a custom
  `ShaderMaterial` for the fade)
- Gives a "floating on white" product-display feel

### Tileset positioning
- Load the tileset at origin
- Apply `positionz` from the config as a vertical offset so the model sits just above
  the ground plane
- Do not apply `clipBox` clipping in this viewer — that is a Mapbox-map concern; show
  the full model here

### Auto-rotation
- The tileset group (or the camera rig) should rotate continuously around the vertical
  (Y) axis at a slow, steady speed
- Should be pauseable on pointer-down / touch-start and resume on release

### Camera
- Perspective camera, slightly elevated angle looking down at the model (e.g. 30–45°
  elevation)
- OrbitControls (from `three/examples/jsm/controls/OrbitControls`) so the user can
  manually orbit / zoom in addition to the auto-rotation
- Auto-rotation pauses while the user is interacting

### Lighting
- Ambient light (soft, neutral)
- One directional light from upper-left to give subtle depth

### Background
- Pure white (`#ffffff`)

---

## Page component structure

```
app/3d/
├── page.tsx          # Server component — reads searchParams, passes tileset id
└── Viewer3D.tsx      # "use client" — Three.js scene, full-screen canvas
```

- `page.tsx` is a Next.js server component. It reads `searchParams.tileset`, looks up
  the matching entry in `tilesets.json`, and passes the resolved URL + positionz to
  `<Viewer3D>`.
- `Viewer3D.tsx` owns the canvas, Three.js setup, 3DTilesRenderer lifecycle, and
  animation loop.
- The canvas should fill `100dvh` / `100dvw` with `overflow: hidden`.

---

## What we are NOT doing

- No Mapbox, no map
- No language routing / i18n
- No Prismic / SliceZone
- No clip-box masking (that lives in Map3DClient)
- No article sidebar or markers
- No navigation bar (this is intended as a bare iframe embed)
- No SSR of the Three.js scene

---

## Dependencies to add

```bash
npm install 3d-tiles-renderer
```

`three` and `@types/three` are already present.

---

## Success criteria

### Automated
- [ ] `npm run build` passes with no errors
- [ ] `npm run lint` passes

### Manual
- [ ] `/3d?tileset=becerra` renders the Becerra model rotating on a white fading
  ground in a full-screen canvas
- [ ] `/3d?tileset=pozasazules` switches to the correct model
- [ ] Unknown `tileset=` param shows a blank/empty state without crashing
- [ ] OrbitControls work — user can zoom and orbit; auto-rotate pauses on drag and
  resumes after release
- [ ] Page is embeddable as `<iframe src="/3d?tileset=becerra" />` and fills the
  iframe correctly

---

## References

- Existing 3D tile usage (Mapbox context): `components/map/Map3DClient.tsx`
- Tileset config: `public/tilesets.json`
- NASA Ames 3DTilesRendererJS: https://github.com/NASA-AMMOS/3DTilesRendererJS
- Routing conventions: `CONTEXT.md` → Architecture → Routing
