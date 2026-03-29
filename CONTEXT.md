# CONTEXT.md — NatGeo Cuatro Ciénegas

> Read this before touching anything. It is the single source of truth for coding agents working on this repo.

---

## What this is

An interactive scrollytelling site about the Cuatro Ciénegas ecosystem in Mexico, built for National Geographic. It combines a scroll-driven narrative (images, text, animations) with a 3D photogrammetry mapbox map and article deep-dives.

Live: `cienegas.org`
Repo: `github.com/pgzmnk/natgeo-cuatrocienegas-v2`

---

## Key directories (tree)

```
app/
├── [lang]/
│   ├── [[...slug]]/     # Universal page router (page.tsx)
│   ├── map/             # 3D map route
│   ├── slice-simulator/
│   └── design-system/
├── api/                 # auth, preview, revalidate, tilesets, images
└── slice-simulator/

slices/                  # Prismic slice components; registry in index.ts
├── Sequence/            # Frame-by-frame scroll animation (most complex)
├── HorizontalScroll/    BlockSequence/  BeforeAfter/  MediaScale/  MediaOverlay/
├── ArticleHeaderBlock/  ArticleGridBlock/  TwoColumns/  GalleryCarousel/  Iframe/
└── index.ts             # Slice registry

components/
├── layout/              # Layout/nav (e.g. Navbar)
├── map/                 # Map3DClient, ThreejsSceneLayer, map UI
└── RichText/            # Prismic rich text renderer

animations/              # Lenis + GSAP (SmoothScrolling.tsx)
config/                  # App/config
customtypes/             # Prismic schemas (do not change)
lib/                     # Shared utilities, Prismic client
hooks/   utils/   types/

public/
├── theatre/             # Theatre.js animation states (.json)
├── fonts/
├── tilesets.json        # 3D tileset config
├── map-points.geojson   # Map markers
└── map-road.geojson
```

---

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Framework | Next.js 16, App Router, TypeScript | |
| CMS (structure) | Prismic | Slices = page sections. **Do not change custom type schemas.** |
| CMS (article body) | Webflow CMS | Rich text only. Migration in progress. |
| Styling | Tailwind CSS v4 | Tokens defined in `app/globals.css` `@theme` block |
| Scroll animation | GSAP + ScrollTrigger + SplitText | Premium plugins — require license |
| Smooth scroll | Lenis | Exposed globally as `window.lenis`. Bridged to ScrollTrigger. |
| 3D map | Three.js + mapbox-3d-tiles | Custom `ThreejsSceneLayer` on Mapbox |
| Map | Mapbox GL v3 | |
| Motion | Framer Motion (`motion`) | Navbar only |
| i18n | Custom (`i18n.ts`) | `en` / `es`. URL segments localized: `articles` → `artículos`, `map` → `mapa` |
| Deployment | Vercel | |

---

## Architecture

### Routing
`app/[lang]/[[...slug]]/page.tsx` is the universal page router. It detects document type from the slug and dispatches:
- `/[lang]` → `home_page` (Prismic singleton) → renders `<SliceZone>`
- `/[lang]/map` → `Map3DClient` (bypasses SliceZone entirely)
- `/[lang]/articles/[uid]` → `article_post` (Prismic) → `ArticleHero` + `SliceZone`
- anything else → `page` (Prismic) → `<SliceZone>`

### Slices (Prismic)
All registered in `slices/index.ts`. Each slice is an isolated React component in `slices/[SliceName]/index.tsx`.

**Slices that exist (with Prismic schema fields and types):**

- **`Sequence`** — frame-by-frame image animation with GSAP scroll snap. Most complex slice. Has known scroll issues.  
  **Primary:** `s3_bucket_url` (Text), `end_fade_out` (Boolean), `background_type` (Select: color | image), `background_color` (Color), `background_image` (Image), `show_scroll_indicator` (Boolean), `text_items` (Group, repeat): `start_percentage` / `end_percentage` (Number), `subtitle` / `title` / `description` (StructuredText), `horizontal_position` (Select: left | center | right), `y_position` (Number), `text_color` (Color), `text_size` (Select: small | medium | large), `background_type` (Select: transparent | color | glassmorphism), `background_color` (Color).

- **`HorizontalScroll`** — horizontal scroll section.  
  **Primary:** `nav_title` (Text), `nav_icon` (Image), `year_subtitle_alignment` / `year_subtitle_font_family` / `year_subtitle_font_weight` (Select), `description_alignment` / `description_font_family` / `description_font_weight` (Select), `timeline` (Group, repeat): `article` (Link → document `article_post`), `section_id` (Text), `year` (Text), `year_subtitle` (StructuredText), `description` (StructuredText), `image` (Image), `image_fit` (Select: cover | contain).

- **`BlockSequence`** — simpler scroll-based block reveal. Three variations: **Default** (color bg), **Media Background**, **Embed Background**.  
  **Primary (all):** `phrase` (Group, repeat): `phrase` (StructuredText), `text_alignment` (Select), `font_family` / `font_weight` (Select), `text_color` (Color). Default adds `background_color` (Color); Media adds `background_media` (Link → media Image/Video); Embed adds `background_embed_url` (Text).

- **`BeforeAfter`** — image comparison slider.  
  **Primary:** `before_image` / `after_image` (Image), `before_title` / `before_subtitle` / `after_title` / `after_subtitle` (StructuredText).

- **`MediaScale`** — media with scroll-driven scale. Two variations: **Media (Image/Video)**, **Embed (YouTube/Vimeo)**.  
  **Primary:** `media` (Link → media Image/Video) or `embed_url` (Text), `center_phrase` (StructuredText), `media_title` / `media_subtitle` (Text).

- **`MediaOverlay`** — media with text overlay.  
  **Primary:** `section_id` (Text), `media` (Link → media Image/Video), `content` (StructuredText), `text_position` (Select: bottom-left | center), `text_color` (Color), `overlay_opacity` (Select: none | light | medium | dark).

- **`ArticleHeaderBlock`** — article section header.  
  **Primary:** `section_id` (Text), `content` (StructuredText), `text_alignment` (Select: left | center | right), `text_color` (Color).

- **`ArticleGridBlock`** — grid of article cards. Two variations: **Default** (two columns), **One Column**.  
  **Primary (Default):** `section_id` (Text), `left_column_content` / `right_column_content` (StructuredText), `left_column_text_alignment` / `right_column_text_alignment` (Select), `text_color` (Color).  
  **Primary (One Column):** `section_id` (Text), `content` (StructuredText), `text_alignment` (Select), `image` (Image), `video_url` (Text), `image_display` (Select: cover | contain), `image_on_right` (Boolean), `text_color` (Color).

- **`TwoColumns`** — two-column layout. Two variations: **Default** (staggered), **One Column**.  
  **Primary (Default):** `section_id` (Text), `left_content` / `right_content` (StructuredText), `text_color` (Color), `reverse_order` (Boolean).  
  **Primary (One Column):** `section_id` (Text), `content` (StructuredText), `text_color` (Color).

- **`GalleryCarousel`** — image carousel (keen-slider).  
  **Primary:** `images` (Group, repeat): `image` (Image).

- **`Iframe`** — iframe embed.  
  **Primary:** `section_id` (Text), `url` (Link, allowText).

**Key rule:** Slices are intentionally isolated from each other. Minimal cross-slice component reuse by design. Do not introduce shared state between slices. Do not change slices schema unless specifically instructed and be conservative if you do. 

### Styling conventions
- Global theme tokens: `app/globals.css` → `@theme { --color-*, --font-* }`
- Utility classes: `text-display`, `text-heading`, `text-subheading`, `text-body`, `text-caption`, `shadow-text` — defined in `globals.css`
- **Problem:** many slices use hardcoded Tailwind classes and inline styles instead of these tokens. Refactoring to use tokens is an ongoing task — do it slice by slice, never globally.
- Font stack: Bamba Bold (title/display), Boska Variable (serif), Switzer Variable (sans), Averia Serif Libre (body)

### Smooth scroll architecture
`animations/SmoothScrolling.tsx` initialises Lenis and exposes it on `window.lenis`. GSAP ScrollTrigger is synced to Lenis via the RAF loop.

**Important workarounds in place (do not remove):**
- All workarounds can be questioned, and actually should be improved on

---

## What is fragile — do not touch without care

### `components/map/Map3DClient.tsx`
The most complex file in the repo (~1000 lines). Manages:
- Mapbox GL initialisation and lifecycle
- Custom `ThreejsSceneLayer` with 3D tileset loading and clipping
- Article markers, sidebar, pegman UX
- Responsive layout between map and article panel

**Rules:**
- Do not refactor its internal state structure
- Do not change how `ThreejsSceneLayer` or `mapbox-3d-tiles` is initialised — it took a long time to get working
- Tileset config lives in `public/tilesets.json` — coordinate changes with PG
- Map geojson data: `public/map-points.geojson`, `public/map-road.geojson` — do not modify

### Prismic custom type schemas (`customtypes/`)
- Do not change field names, types, or remove fields
- Adding new optional fields is OK only with PG involved so he can redeploy via slicemachine
- Article `idx` field controls display order — respect it

### Theatre.js states (`public/theatre/*.json`)
- These are animation keyframe states for 3D sequences
- Do not modify programmatically

### `animations/SmoothScrolling.tsx`
- The Lenis + ScrollTrigger integration is carefully tuned
- Do not change RAF loop, resize logic, or the double-timeout refresh pattern

---

## What is intentionally weird

- `Sequence` locks `document.body.style.overflow` + calls `lenis.stop()` during image preload, then releases. This is intentional — it blocks scroll until frames are ready. It looks like a bug, it isn't. THAT SAID, WE WILL REFACTOR THIS SOON.
- `Navbar` uses `motion` (Framer Motion) while everything else uses GSAP. This is intentional — Navbar is a small isolated component and doesn't need ScrollTrigger.
- `Map3DClient` uses `useSearchParams` — this drives deep-linking to specific articles from external URLs.
- `app/[lang]/map/page.tsx` is also imported and rendered inline from `[[...slug]]/page.tsx` — the map page is both a standalone route and an inline component. This is intentional routing architecture.
- Scrollbar is hidden via CSS (`display: none`) on all platforms. This is a design decision.
- `overscroll-behavior: none` on body prevents rubber-band bounce on mobile — intentional.

---

## Webflow CMS integration (in progress)

Articles currently get all content from Prismic slices. The goal is to move article body rich text to Webflow CMS and render it here.

**Pattern (reference: `/Users/pg/code/demo_agentic_workflows/demo_webflowcloud`):**
- Each Prismic `article_post` document has (or will have) a `webflow_slug` field — a keyword/slug that maps to a Webflow CMS item
- At render time, fetch the Webflow item by slug, extract the `richtext` field, render as HTML
- This is a Webflow-for-rendering-only pattern — Webflow is not the source of truth for anything except rich text content

**Do not:**
- Replicate Webflow's full CMS structure in Prismic
- Use Webflow for anything other than article body rich text

---

## Tests (to be added)

Priority test cases:
1. Articles as map layers — verify each article with a valid `idx` and `enabled: true` renders a marker on the map at the correct coordinates
2. Scroll interaction — use Playwright to verify `ScrollTrigger` pins/unpins correctly on `Sequence` slice; verify Lenis does not conflict with native scroll on mobile

---

## Per-issue context files

Each Linear issue has a corresponding context file written at the time the issue is scoped. These live in `CONTEXT-ISSUES/` and follow the naming pattern `NAT-XX-[slug].md`.

**Pattern for agents:**
1. Read `CONTEXT.md` first (this file) for stack, architecture, and what not to touch
2. Read the issue-specific context file: `CONTEXT-ISSUES/NAT-XX-[slug].md` before starting work on that issue

**Example:**
- Issue NAT-7 (Map Overview slice) → `CONTEXT-ISSUES/NAT-7-map-overview.md`
- Issue NAT-8 (future) → `CONTEXT-ISSUES/NAT-8-[slug].md`

Context files are written by humans to scope the work and explain decisions, keeping agents' context windows clean and focused.

---

## Commands

```bash
npm run dev          # local dev server
npm run build        # production build
npm run lint         # eslint
npm run slicemachine # Prismic slice machine UI
```
