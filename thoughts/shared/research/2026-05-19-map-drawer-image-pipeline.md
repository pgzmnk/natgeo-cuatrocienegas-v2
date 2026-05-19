---
date: 2026-05-19T20:31:19Z
researcher: pgzmnk
git_commit: 73d6d080ade4a2131fea00732e39b63cc088ed41
branch: main
repository: pgzmnk/natgeo-cuatrocienegas-v2
topic: "How images in the /map article drawer work — context for a future Lightroom-gallery scraper that caches images and serves them from S3"
tags: [research, codebase, map, article-drawer, images, lightroom, webflow, prismic, s3]
status: complete
last_updated: 2026-05-19
last_updated_by: pgzmnk
---

# Research: Map drawer image pipeline (current state)

**Date**: 2026-05-19T20:31:19Z
**Researcher**: pgzmnk
**Git Commit**: 73d6d080ade4a2131fea00732e39b63cc088ed41
**Branch**: main
**Repository**: pgzmnk/natgeo-cuatrocienegas-v2

## Research Question

Understand how the images in the drawer on `/map` page components work. The eventual goal — out of scope for this document — is an API endpoint that scrapes Lightroom shared galleries (e.g. `https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6`) on ad‑hoc command, caches the images, and serves them individually via S3 URLs. This document only describes the current state of the drawer image pipeline.

## Summary

The drawer that opens on the `/map` page has two visual states with two entirely separate image sources:

1. **Landing state** (no article selected) — renders a CSS `background-image` hero plus a horizontal row of article thumbnail cards. Both images come from **Prismic** fields, resolved via `asImageSrc()` and served from Prismic's imgix CDN (`images.prismic.io`).

2. **Open‑article state** — renders an `ArticleHero` image (from Prismic) at the top, then the article body as **raw HTML injected from Webflow CMS** (`fieldData.richtext` / `fieldData.es`). Every `<img>` inside that HTML is a Webflow asset on `uploads-ssl.webflow.com`. After `innerHTML` assignment, the drawer loops over those `<img>` tags and rewrites their `src` to append a `?w=…` Webflow CDN width param.

3. Below the rich text the drawer can mount a **Lightroom gallery iframe** (`https://lightroom.adobe.com/embed/...` or `…/shares/...`). The URL is **authored in Webflow CMS** (under one of several field‑name variants, e.g. `url-lightroom`, `URLLightroom`, `url_lightbox`). It is normalized server‑side, dark‑themed via query params, probed for availability, then embedded as an `<iframe>` — the gallery's individual photos are never fetched by this app; Lightroom serves them inside its own iframe.

Slices that exist under `/slices/` (`GalleryCarousel`, `BeforeAfter`, `MediaScale`, `MediaOverlay`, `HorizontalScroll`, `ArticleGridBlock`, `Sequence`, `BlockSequence`, `TwoColumns`, `ArticleHeaderBlock`) are **never rendered inside the drawer** and are **not rendered on the article page route either** — article body content comes exclusively from Webflow rich text in both contexts.

There is no scraping infrastructure, no S3 SDK dependency, and no image‑caching API endpoint in the current codebase. The Sequence slice today uses a Lottie JSON file, not S3 frame sequences (the historical S3‑frame implementation referenced in `CONTEXT-ISSUES/NAT-22-…` has been replaced).

## Detailed Findings

### A. The drawer's component graph

Server entry — `app/[lang]/map/page.tsx:23-39`:
- Parallel Prismic fetches: `client.getAllByType("article_post", { lang, orderings: { field: "my.article_post.idx", direction: "desc" } })` and `client.getSingle("map2", { lang })`.
- Passes three props to the client tree: `articles`, `lang`, `landingDrawerImage` (= `mapPage.data.landing_drawer_image`, a Prismic `ImageField`). No image URLs are computed server‑side.

Client tree — `components/map/Map3DClient.tsx`:
- `articlesToLocations(articles, lang)` (`utils/articleToLocation.ts:10-39`) builds a per‑location `imageUrl` for map‑hover tooltips by calling `asImageSrc(data.article_main_image, { w: 320, h: 240, fit: 'crop', auto: ['compress','format'] })`.
- Mounts `<ArticleDrawer>` (`Map3DClient.tsx:1672-1692`). When `articleSlug` is null, the drawer's `children` is `<LandingPanelContent>`; otherwise the drawer fetches and renders the article.

Drawer shell — `components/map/ArticleDrawer.tsx`:
- Renders desktop and mobile shells (`md:block` / `md:hidden`).
- A single `ArticleDrawerContent` instance is mounted in whichever shell matches the current viewport breakpoint, with the scroll‑container ref swapped between `desktopScrollRef` and `mobileScrollRef` (`ArticleDrawer.tsx:259-356`).
- The selected lines (`ArticleDrawer.tsx:181-189`) are the `vertical` CSS for the close‑pill button — unrelated to images.

### B. Landing state image sources

**1. Landing hero** — `components/map/LandingPanel.tsx:41-76`
- CSS `background-image` on an absolutely‑positioned `<div>`.
- Source: `asImageSrc(landingDrawerImage)` if the Prismic field is filled, else the hardcoded static `/landing-cover.jpg`.
- `asImageSrc()` is called with no transform options, so it returns the raw Prismic CDN URL (no `?w=…` clamp).

**2. Article thumbnail cards** — `components/map/LandingPanelArticles.tsx:60-111`
- Bare `<img loading="lazy" decoding="async">` (not `next/image`).
- Source: `asImageSrc(article.data.article_main_image, { w: SOURCE_WIDTHS.landingCard })` → appends `?w=320` (from `lib/mediaSizing.ts:12`).
- `alt` comes from `article.data.article_main_image.alt`.
- The same `<LandingPanelArticles>` is also rendered at the *bottom* of an open article (`ArticleDrawerContent.tsx:574-582`) with `mode="single"` and `excludeSlug={slug}` — "more articles" carousel.

**3. `LandingPanelFacts.tsx` and `LandingPanelWeather.tsx`** — no images at all (text and emoji only).

**4. `ArticleListItem.tsx`** — also renders no image; just title, status dot, and description text.

### C. Open‑article image sources

**1. `ArticleHero` (`components/ArticleHero.tsx`)** — the hero strip at the top of an open article.
- Compact‑mode branch (the one used by the drawer; `compact={true}` passed at `ArticleDrawerContent.tsx:405-409`) renders a `next/image` with `fill`, `priority={false}`, `quality={90}`, `sizes={MEDIA_SIZES.heroDrawer}` (= `"(max-width: 767px) 100vw, (max-width: 1279px) 33vw, 30vw"`, from `lib/mediaSizing.ts:3`).
- `src` is `asImageSrc(data.article_main_image)` (Prismic CDN URL with no transform params).
- A gradient overlay is layered above (`ArticleHero.tsx:191`).

**2. Webflow rich‑text body** — `components/map/ArticleDrawerContent.tsx:352-386`
- The drawer fetches `GET /api/webflow/[slug]?locale=…`. The route returns `{ html, lightboxUrl, videoUrl }` where `html` is `article.fieldData.richtext` (en) or `article.fieldData.es` (es) from the Webflow CMS — a raw HTML string (`app/api/webflow/[slug]/route.ts:24`, `lib/webflow.ts`).
- That HTML is assigned via `node.innerHTML = html` (`ArticleDrawerContent.tsx:367`).
- Immediately after, every nested `<img>` is mutated (`ArticleDrawerContent.tsx:370-376`):
  - `img.loading = 'lazy'`, `img.decoding = 'async'`.
  - If the `src` host is `uploads-ssl.webflow.com`, `transformWebflowDrawerImageSrc(src, window.innerWidth)` (`lib/mediaSizing.ts:35-37`) appends `?w=N` where N depends on viewport width: `≤480 → 640`, `≤768 → 768`, `≤1280 → 960`, otherwise `1280`.
  - Non‑Webflow `<img>` URLs are left untouched.
- No `srcset`, no blur placeholder, no `next/image` wrapper — these images render as plain DOM `<img>` because they live inside HTML that came from Webflow.

**3. "More articles" carousel at the bottom** — same `<img>`/Prismic `?w=320` pattern as the landing cards (`LandingPanelArticles.tsx:99-111`).

### D. The Lightroom gallery flow (most relevant to the future scraper)

This is the only Lightroom integration in the codebase, and it is iframe‑embed only — there is no image fetching/scraping anywhere today.

**Source URL discovery** — `lib/webflow.ts:13-68, 124-137, 242-247, 276`:
- The Webflow article item's `fieldData` may carry a Lightroom URL under one of seven differently‑cased keys: `url-lightroom`, `URLLightroom`, `url_lightbox`, `URL_Lightroom`, `urlLightbox`, `urlLightroom`, `URL_Lightbox`.
- `getLightboxCandidate()` walks that priority list and returns the first non‑empty string.

**URL normalization & theming** — `applyLightroomBlackThemeParams(url)`:
- If `hostname === "lightroom.adobe.com"`, appends `background_color=#000000` and `color=#D0C8B4` query params for dark theme consistency with the drawer.

**Liveness probe** — `probeIframeUrl()`:
- HEAD with GET fallback.
- A specific bypass exists for trusted Lightroom embeds: `isTrustedLightroomEmbed(url)` (`lib/webflow.ts:242-247`) — if the host is `lightroom.adobe.com`, the iframe is allowed to render even when the probe fails.

**Server endpoint** — `app/api/webflow/[slug]/route.ts`:
- `GET /api/webflow/[slug]?locale=en|es`
- Calls `getWebflowArticleBySlug(slug)` which performs `GET https://api.webflow.com/v2/collections/${WEBFLOW_COLLECTION_ID}/items` with `Authorization: Bearer ${WEBFLOW_API_TOKEN}` and `{ next: { revalidate: 60 } }` ISR.
- Returns `{ html, lightboxUrl, videoUrl }` with response `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- Env vars (server‑only, no `NEXT_PUBLIC_` prefix): `WEBFLOW_API_TOKEN`, `WEBFLOW_COLLECTION_ID`. Present in `.env` per the locator agent.

**Drawer consumption** — `components/map/ArticleDrawerContent.tsx`:
- Stores `lightboxUrl` in state.
- A deferred‑load flag `shouldLoadGallery` gates iframe mount; the iframe is only created after content paint and an idle window (`requestIdleCallback` with a 2s fallback, ~lines 299-345 / 420-491). A `?gallery=false` URL param disables it entirely.
- Inline iframe attributes: `loading="lazy"`, `allowFullScreen`.
- A fullscreen "expand" mode reparents the iframe into a `position: fixed` portal over `document.body` (`ArticleDrawerContent.tsx:505-568`); while open, the map orbit is paused via `isGalleryFullscreenOpenRef`.
- The full‑page article route does the same thing through `components/WebflowRichText/WebflowRichTextClient.tsx:158`.

### E. The `/map` server data flow

| Step | Location | What happens |
|---|---|---|
| Locale extract | `app/[lang]/map/page.tsx:17` | `lang` from URL |
| Prismic articles | `page.tsx:24-29` | `getAllByType("article_post")`, ordered by `idx` desc, `force-cache` + tag `"prismic"` |
| Prismic map doc | `page.tsx:31` | `getSingle("map2")` |
| Client props | `page.tsx:35-39` | `articles`, `lang`, `landingDrawerImage` |
| Hover‑tooltip image URLs | `Map3DClient.tsx:776-778` + `utils/articleToLocation.ts:33-38` | `asImageSrc(article_main_image, { w:320, h:240, fit:crop })` per article |
| Tooltip render | `components/map/MarkerTooltip.tsx:70-80` | `<Image src={imageUrl} unoptimized />` — Next image optimizer bypassed, URL passes through to Prismic |
| `tilesets.json` (3D meshes — not images) | `Map3DClient.tsx:279, 711` | Two fetches; loads 3D Cesium tilesets from `https://geoml-fused.s3.us-west-2.amazonaws.com/...` (this is the only live S3 reference in the runtime — 3D tile data, not photos) |
| Drawer open | `Map3DClient.tsx:852-856` | Pushes `?article=<uid>`; `ArticleDrawerContent` fetches `/api/webflow/[slug]` |
| Metadata | `page.tsx:47-109` | Separate `getSingle("map")` for OG/twitter; `asImageSrc(meta_image, { w:1200, h:630, fit:crop })` |

### F. API surface today

| Endpoint | Method | External service | Cache | Auth/env |
|---|---|---|---|---|
| `/api/auth` | POST | — | sets `site_pass` cookie (24h) | `SITE_PASSWORD` |
| `/api/exit-preview` | GET | Prismic (via `@prismicio/next`) | — | Prismic SDK |
| `/api/preview` | GET | Prismic | — | `NEXT_PUBLIC_PRISMIC_ENVIRONMENT` |
| `/api/revalidate` | POST | — | clears tag `"prismic"` | — |
| `/api/tilesets` | GET / POST | filesystem (`public/tilesets.json`) | GET: `no-store`; POST blocked in prod | `NODE_ENV` |
| `/api/weather` | GET | `api.open-meteo.com` (no key) | fetch `revalidate: 86400`; resp `s-maxage=86400, stale-while-revalidate=604800` | — |
| `/api/webflow/[slug]` | GET | `api.webflow.com/v2/collections/{id}/items` | fetch `revalidate: 60`; resp `s-maxage=60, stale-while-revalidate=300` | `WEBFLOW_API_TOKEN`, `WEBFLOW_COLLECTION_ID` |

There is **no** image proxy, no scraper, no S3 client, no caching endpoint for images. The Webflow endpoint is the closest example of the "fetch external service → normalize → cache → return" shape.

### G. Slices and image fields (reference — none of these render inside the drawer today)

| Slice | Image/media field | Type | Render | CDN |
|---|---|---|---|---|
| `BeforeAfter` | `before_image`, `after_image` | Prismic `Image` | `PrismicNextImage` (`fill`) | Prismic imgix |
| `MediaScale` default | `media` | `Link → media` (Image/Video) | `MediaRenderer` → `next/image` or `<video>` | Prismic |
| `MediaScale` embed | `embed_url` | `Text` (YouTube) | `MediaRenderer` → `<iframe>` | YouTube |
| `MediaOverlay` | `media` | `Link → media` | `MediaRenderer` | Prismic |
| `HorizontalScroll` | `timeline[].image` | Prismic `Image` (group) | `PrismicNextImage` (`fill`) | Prismic imgix |
| `ArticleGridBlock` oneColumn | `image` | Prismic `Image` | `next/image` (raw `.url`) | Prismic imgix |
| `ArticleGridBlock` | `video_url` | `Text` (YouTube) | `MediaRenderer` → `<iframe>` | YouTube |
| `Sequence` | `lottie_file` | `Link → media` (JSON) | `lottie-web` `loadAnimation({ path })` | Prismic media CDN |
| `BlockSequence` mediaBg | `background_media` | `Link → media` | `MediaRenderer` | Prismic |
| `BlockSequence` embedBg | `background_embed_url` | `Text` | `MediaRenderer` → `<iframe>` | YouTube/Vimeo |
| `TwoColumns` | inline images in StructuredText | rich text | `next/image` via custom serializer | Prismic imgix |
| `ArticleHeaderBlock` | — | — | — | — |

Notes:
- `slices/GalleryCarousel/` referenced in `CONTEXT.md:116-117` and the `Map2Document.slices` registry **does not exist as a directory** in the current repo. The `slices/index.ts` registry omits it.
- `slices/Sequence/mocks.json:6` still mentions `"s3_bucket_url"`, but the live `slices/Sequence/index.tsx` has no `s3_bucket_url` reference — it uses `lottie_file` instead. The historical S3‑frame pipeline described in `CONTEXT-ISSUES/NAT-22-…` and `NAT-34-…` (which used `/api/image?bucketPath=s3://…` and the `geoml-fused` bucket) has been removed; no `/api/image` or `/api/images` route exists today.

### H. Shared image utilities

- `lib/mediaSizing.ts`
  - `MEDIA_SIZES` (lines 1‑9): named `sizes` strings (`heroDrawer`, `mediaFullBleed`, `articleGridColumn`, `twoColumnsImage`, …) and `SOURCE_WIDTHS = { landingCard: 320 }`.
  - `getWebflowDrawerImageWidth(viewportWidth)` (line 15), `getWebflowPageImageWidth(viewportWidth)` (line 22): viewport → width buckets.
  - `appendWebflowWidthParam(src, width)` (line 29, private).
  - `transformWebflowDrawerImageSrc(src, viewportWidth)` (line 35) — used by `ArticleDrawerContent.tsx:375`.
  - `transformWebflowPageImageSrc(src, viewportWidth)` (line 39) — used by `WebflowRichTextClient.tsx:109`.

- `utils/articleToLocation.ts:33-38` — builds `imageUrl` for tooltips with `{ w:320, h:240, fit:'crop', auto:['compress','format'] }`.

- `lib/jsonLd.ts:29, 37, 48` — passes `imageUrl` strings through to JSON‑LD; no transform.

### I. Hosts allowed by `next/image`

`next.config.ts:5-14` (current, on `main` at `73d6d08`):

```ts
images: {
  remotePatterns: [
    { protocol: "https", hostname: "images.prismic.io" },
    { protocol: "https", hostname: "*.cdn.prismic.io" },
    { protocol: "https", hostname: "uploads-ssl.webflow.com" },
    { protocol: "https", hostname: "assets-global.website-files.com" },
    { protocol: "https", hostname: "cdn.prod.website-files.com" },
    { protocol: "https", hostname: "d3e54v103j8qbb.cloudfront.net" },
  ],
}
```

No `unoptimized: true` global flag is set (despite `CONTEXT-ISSUES/NAT-22-…` describing that decision as completed). Vercel image optimization is therefore active for the listed hosts. Some call sites pass `unoptimized` per‑image — e.g. `MarkerTooltip.tsx:70-80` and `Navbar.tsx:104`.

### J. Image dependencies in `package.json`

- The locator agent's scan: the only image/scraping‑related dependency present is `@playwright/test` (devDependency, for e2e tests).
- Not present: `sharp`, `puppeteer`, `cheerio`, `jsdom`, `@aws-sdk/client-s3`, `formidable`, `multer`, `busboy`, `imagekit`, `cloudinary`, `imgix`, `undici`, `node-fetch`.

### K. Environment files

- `.env` has `GH_TOKEN`, `MAPBOX_TOKEN`, `WEBFLOW_API_TOKEN`, `WEBFLOW_COLLECTION_ID`, `WEBFLOW_BASE`.
- `.env.local` has `NEXT_PUBLIC_MAPBOX_TOKEN`.
- No `AWS_*`, `S3_*`, or bucket variables exist. No `.env.example` template.

## Code References

- `app/[lang]/map/page.tsx:23-39` — server data fetch + props to `Map3DClient`
- `components/map/Map3DClient.tsx:776-778` — articles → locations memo (builds tooltip image URLs)
- `components/map/Map3DClient.tsx:1672-1692` — drawer mount
- `components/map/ArticleDrawer.tsx:259-356` — single‑instance drawer content with viewport‑aware scroll ref
- `components/map/ArticleDrawer.tsx:163-214` — `CollapseButton` (the user's originally selected lines, 181‑189, are its `vertical` style)
- `components/map/LandingPanel.tsx:41-76` — landing CSS hero background
- `components/map/LandingPanelArticles.tsx:60-111` — `<img>` thumbnail cards with `?w=320`
- `components/map/ArticleDrawerContent.tsx:352-386` — Webflow HTML injection + post‑injection `<img>` mutation
- `components/map/ArticleDrawerContent.tsx:299-345, 420-491, 505-568` — Lightroom iframe deferred load + fullscreen portal
- `components/map/MarkerTooltip.tsx:70-80` — hover tooltip `next/image` (with `unoptimized`)
- `components/ArticleHero.tsx:81-83, 187-193, 291-295` — hero `next/image` in compact + full layouts
- `app/api/webflow/[slug]/route.ts` — Webflow proxy/normalizer endpoint
- `lib/webflow.ts:13-68, 124-137, 194, 242-276` — Webflow field‑variant resolution, Lightroom theming, video URL normalization, Lightroom embed trust check
- `lib/mediaSizing.ts:1-41` — sizes table + Webflow width helpers + `transformWebflowDrawerImageSrc`
- `utils/articleToLocation.ts:10-39` — Prismic → location DTO including `imageUrl`
- `next.config.ts:5-14` — allowed image hosts

## Architecture Documentation

Three independent image sources feed the drawer today:

1. **Prismic** (`images.prismic.io`, imgix) — structured `Image` fields read via `@prismicio/client` helpers (`asImageSrc`, `isFilled.image`). Width control is done by passing `{ w, h, fit, auto }` to `asImageSrc`. The drawer uses this for: landing hero, landing/more‑articles thumbnails, the article hero, and the map‑hover tooltip.

2. **Webflow** (`uploads-ssl.webflow.com`) — raw HTML returned from the Webflow CMS via `/api/webflow/[slug]`. Images inside that HTML are mutated client‑side to add `loading="lazy"` and a `?w=N` width param. Width is chosen by viewport bucket (`transformWebflowDrawerImageSrc`).

3. **Adobe Lightroom** (`lightroom.adobe.com`) — only ever embedded as an `<iframe>`. The URL is authored in Webflow CMS under one of seven differently‑cased field names. The server normalizes the URL, applies dark‑theme query params, and probes liveness with a trust‑bypass for known Lightroom hosts.

The drawer never renders Prismic `SliceZone` content for an `article_post`. Article body slices defined in `/slices/` are not used inside the drawer or on the standalone article route — Webflow rich text is the body source in both contexts.

The `/api/webflow/[slug]` handler is the architectural template the codebase has for a "fetch external service → normalize → cache via Next.js `revalidate` + `Cache-Control` headers → return JSON" endpoint. It uses `WEBFLOW_API_TOKEN` and `WEBFLOW_COLLECTION_ID` server‑only env vars with 60s ISR revalidation and `s-maxage=60, stale-while-revalidate=300` response headers.

## Historical Context (from CONTEXT-ISSUES/ and thoughts/)

- `CONTEXT-ISSUES/NAT-22-replace-vercel-image-optimization.md` — describes a plan to add `images: { unoptimized: true }` globally and an `app/api/image/route.tsx` S3 proxy (with `Cache-Control: public, max-age=31536000, immutable`) used by the Sequence slice's `s3_bucket_url` frames. The current `next.config.ts` does **not** have `unoptimized: true`, and `app/api/image/route.tsx` / `app/api/images/route.tsx` do **not** exist in the repo at `73d6d08`. Sequence has since migrated to a `lottie_file` field. This historical doc is therefore stale with respect to the current code.
- `CONTEXT-ISSUES/NAT-8-split-pane-map-article-drawer.md` — original spec of the article drawer; documents the URL‑param (`?article=<uid>`) routing pattern still in use.
- `CONTEXT-ISSUES/NAT-7-map-overview.md` / `NAT-7-map-overview.debug.md` — original map overview design.
- `CONTEXT-ISSUES/NAT-26-timeline-cards.md`, `NAT-44-video-sequence-slice.md`, `NAT-53-mapoverview-article-open-in-map-drawer.md` — referenced but image pipeline is unchanged from what's documented above.
- `thoughts/shared/handoffs/general/2026-04-01_07-40-53_mobile-perf-non-map-changes.md` — notes mobile perf items including ArticleDrawer dedup (now present at `ArticleDrawer.tsx:259-356`), Webflow image lazy/`?w=` post‑processing (now present at `ArticleDrawerContent.tsx:370-376`), and explicit guidance that `shouldLoadGallery` gating is "well‑implemented" and should not be modified.

## Related Research

None previously in `thoughts/shared/research/` (directory created by this document).

## Open Questions

- Whether the `next.config.ts` divergence from `NAT-22` (no `unoptimized: true`, full `remotePatterns` list intact) is intentional or a partial revert.
- Whether the `slices/GalleryCarousel/` slice that `CONTEXT.md:116-117` and the Prismic `Map2Document` schema (`prismicio-types.d.ts`) still reference is meant to come back.
- The exact bandwidth/connection condition that flips `shouldLoadGallery` to `true` — the handoff calls it "well‑implemented" but the precise gating predicate inside `ArticleDrawerContent.tsx:299-345` was not exhaustively traced here.