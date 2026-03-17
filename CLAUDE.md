## Before you code

1. Read `CONTEXT.md` — single source of truth for stack, architecture, what not to touch
2. Read the issue-specific context file in `CONTEXT-ISSUES/NAT-XX-[slug].md` for detailed scoping and decisions
3. Only then start work on that issue

---

## Project overview

Interactive scrollytelling site about the Cuatro Ciénegas ecosystem in Mexico, built for National Geographic.

- **Live:** `cienegas.org`
- **Repo:** `github.com/pgzmnk/natgeo-cuatrocienegas-v2`
- **Framework:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4

---

## Key directories

```
app/
├── [lang]/
│   ├── [[...slug]]/     # Universal page router — detects doc type and dispatches
│   ├── map/             # Standalone 3D map route
│   ├── slice-simulator/ # Prismic slice previews
│   └── design-system/
├── api/                 # auth, preview, revalidate, tilesets, images (S3 proxy)
└── globals.css          # Tailwind @theme tokens, utility classes, .webflow-richtext styles

slices/                  # Prismic slice components; registry in index.ts
├── Sequence/            # Frame-by-frame scroll animation — most complex
├── HorizontalScroll/    # Timeline with horizontal scroll
├── BlockSequence/  BeforeAfter/  MediaScale/  MediaOverlay/
├── ArticleHeaderBlock/  ArticleGridBlock/  TwoColumns/  GalleryCarousel/  Iframe/
├── MapOverview/         # Lazy-loaded Mapbox section on landing page
└── index.ts             # Slice registry (all via next/dynamic)

components/
├── layout/              # Navbar, Footer
├── map/                 # Map3DClient, ArticleDrawer, ArticleDrawerContent, MapMarkers
├── WebflowRichText/     # Server component — renders Webflow CMS richtext for articles
└── RichText/            # Prismic rich text renderer (used by slices, NOT articles)

lib/
├── webflow.ts           # Webflow API client (getWebflowArticleBySlug)
└── utils.ts             # Shared utilities

animations/              # Lenis + GSAP (SmoothScrolling.tsx)
tests/e2e/               # Playwright smoke tests
utils/   hooks/   types/
public/
├── theatre/             # Theatre.js animation states (.json) — do not edit
├── tilesets.json        # 3D tileset config
└── map-points.geojson   # Map markers
```

---

## Commands

```bash
npm run dev          # local dev server
npm run build        # production build
npm run lint         # eslint
npm run slicemachine # Prismic slice machine UI
npm run test:e2e     # Playwright tests (requires dev server running)
```

---

## Architecture decisions in force

### Routing
`app/[lang]/[[...slug]]/page.tsx` dispatches by document type:
- `/[lang]` → home_page (Prismic singleton) → `<SliceZone>`
- `/[lang]/map` or `/[lang]/mapa` → `Map3DClient` (bypasses SliceZone)
- `/[lang]/articles/[uid]` or `/[lang]/artículos/[uid]` → `ArticleHero` + `<WebflowRichText>` (no SliceZone)
- anything else → `page` (Prismic) → `<SliceZone>`

### Article body: Webflow CMS (NAT-11)
Articles use **Webflow CMS** for body rich text, not Prismic slices. Architecture:
- `lib/webflow.ts` fetches article by `webflow_slug` from Webflow API v2
- `components/WebflowRichText/index.tsx` renders the HTML from Webflow
- `.webflow-richtext` CSS block in `globals.css` handles all `w-richtext-*` classes
- `components/RichText/` is a separate system used only by slices — do not conflate
- **Spanish locale:** currently renders English (`en` field) with `// TODO: use sp field for es locale` marker

Required env vars:
```
WEBFLOW_API_TOKEN=...
WEBFLOW_COLLECTION_ID=...
```

### Image optimization (NAT-22)
`next.config.ts` sets `images: { unoptimized: true }` globally. Vercel image optimization is bypassed:
- Prismic images are served via imgix CDN natively
- S3 frame images (Sequence) go through `/api/image` proxy with `Cache-Control: immutable`
- Webflow images are plain `<img>` tags (rendered via `dangerouslySetInnerHTML`)
- Do NOT add back `remotePatterns` or `localPatterns` — they are no longer needed

### i18n routing
- Locales: `en-us` (simple: `en`) and `es-mx` (simple: `es`)
- URL segments localized: `articles` → `artículos`, `map` → `mapa`
- `/es/mapa` is a valid route — `utils/documentType.ts` checks for both `"map"` and `"mapa"`
- For map path construction always use: `locale === 'es' ? 'mapa' : 'map'`

### Map lazy-loading pattern
**Never import `mapbox-gl` at module level** in any component outside `Map3DClient`. It must be dynamically imported inside an `IntersectionObserver` callback. See `slices/MapOverview/index.tsx` for the canonical pattern.

### Slices
All slices registered in `slices/index.ts` via `next/dynamic()`. Each slice is isolated — no shared state between slices by design. Do not change Prismic slice schemas without PG involvement and Slice Machine.

---

## Critical files — handle with care

| File | Risk | Rule |
|---|---|---|
| `components/map/Map3DClient.tsx` | ~1000 lines, manages Mapbox + Three.js lifecycle | Do not refactor state; do not change ThreejsSceneLayer init |
| `animations/SmoothScrolling.tsx` | Lenis + GSAP ScrollTrigger bridge | Do not change RAF loop, resize logic, or double-timeout refresh |
| `customtypes/` | Prismic schemas | Do not edit JSON directly; use `npm run slicemachine` |
| `public/theatre/*.json` | Theatre.js animation keyframes | Do not modify programmatically |
| `public/tilesets.json` | 3D tileset config | Coordinate changes with PG |

---

## What is intentionally unusual

- `Sequence` locks `document.body.style.overflow` and calls `lenis.stop()` during image preload. This is intentional (blocks scroll until frames ready). Scheduled for refactor.
- `Navbar` uses Framer Motion (`motion`) while all other animations use GSAP. Intentional — Navbar is isolated.
- `Map3DClient` uses `useSearchParams` for deep-linking to articles from external URLs.
- `app/[lang]/map/page.tsx` is both a standalone route and rendered inline from `[[...slug]]/page.tsx`. Intentional.
- Scrollbar hidden via CSS `display: none`. Design decision.
- `overscroll-behavior: none` on body — prevents rubber-band on mobile. Intentional.

---

## Styling conventions

- Theme tokens: `app/globals.css` → `@theme { --color-*, --font-* }`
- Utility classes: `text-display`, `text-heading`, `text-subheading`, `text-body`, `text-caption`, `shadow-text`
- Font stack: Bamba Bold (titles/display), Boska Variable (serif), Switzer Variable (sans), Averia Serif Libre (body)
- Pink accent token: `var(--color-pink)` — use instead of hardcoded `#FFCE00` (yellow) which is being phased out
- Many slices still use hardcoded Tailwind classes — refactor to tokens slice-by-slice only

---

## Tests (Playwright)

Smoke tests exist at `tests/e2e/`:
- `landing-page.spec.ts` — sections render, scroll doesn't crash (desktop + mobile)
- `map-page.spec.ts` — Mapbox canvas renders, markers present (desktop + mobile)

Config: `playwright.config.ts` — base URL `http://localhost:3000`, 90s timeout, Chromium only, GPU flags for Mapbox/Three.js.

---

## Issue context files

Each Linear issue has a context file in `CONTEXT-ISSUES/`:
```
NAT-7   map-overview.md          — MapOverview slice
NAT-8   split-pane-map-article-drawer.md
NAT-10  landing-feature-navigation.md
NAT-11  webflow-richtext.md      — Webflow CMS article body integration
NAT-14  basic-tests.md           — Playwright smoke tests
NAT-19  playwright-map-overview.md
NAT-22  replace-vercel-image-optimization.md — unoptimized: true
NAT-26  timeline-cards.md        — HorizontalScroll styling (pink accent, Bamba font)
NAT-27  landing-footer-3d-map.md — FooterMap slice
NAT-28  enable-es-map.md         — /es/mapa route fix
NAT-29  cleanup-article.md       — ArticleDrawer debug code removal, richtext width fix
```

Always read the relevant context file before starting work on an issue.
