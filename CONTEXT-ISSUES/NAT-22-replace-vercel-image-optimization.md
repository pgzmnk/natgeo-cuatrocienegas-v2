# CONTEXT-NAT-22 — Refactor: Replace Vercel Image Optimization with self-hosted solution

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-22 only. Do not touch anything outside this scope.

---

## Why this exists

Vercel's free tier image optimization is capped at 5,000 transformations/month and has been fully consumed. Any additional `next/image` usage that routes through Vercel's transformation pipeline now errors. The fix is to stop relying on Vercel for image optimization entirely.

---

## Audit: where `next/image` is used today

8 files import `next/image`. Each falls into one of two categories based on where the image originates:

### Category A — Prismic images (trigger Vercel optimization)
These use external URLs from `images.prismic.io` (imgix-backed CDN). Vercel intercepts and transforms them.

| File | Usage | Props |
|---|---|---|
| `components/ArticleHero.tsx` (lines 89, 160) | Full-bleed article hero background | `fill`, `priority`, `quality={90}`, `sizes="100vw"` |
| `components/ArticleNavigation.tsx` (lines 61, 98) | Prev/next article thumbnails | `fill`, `sizes="(max-width: 768px) 50vw, 25vw"` |
| `components/RichText/index.tsx` (line 281) | Images inside Prismic rich text | `fill`, `sizes` |
| `slices/Sequence/index.tsx` (line 340) | Background image when `background_type === "image"` | `fill`, `priority`, `quality={90}` |
| `slices/ArticleGridBlock/index.tsx` (line 186) | Grid block image | `fill`, `sizes` |
| `slices/TwoColumns/index.tsx` (line 80) | Column image inside rich text serializer | `fill`, sizes |
| `components/MediaRenderer.tsx` (line 103) | Prismic-linked images (not video) | `fill`, `sizes="100vw"`, `priority` |

### Category B — Already bypassing Vercel optimization
These do not need to change:

| File | Usage | Why exempt |
|---|---|---|
| `components/map/MarkerTooltip.tsx` (line 70) | Map marker hover tooltip | Already has `unoptimized` prop |
| `slices/Sequence/index.tsx` (lines 347) | S3 frame images | Served via local `/api/image` proxy (see below) |

---

## Existing infrastructure: `/api/image` and `/api/images`

Two image API routes already exist:

- **`app/api/image/route.tsx`** — S3 proxy. Takes `?bucketPath=s3://...`, fetches the raw image from S3, returns it with `Cache-Control: public, max-age=31536000, immutable`. No transformation (no sharp). The `Sequence` slice uses this to serve frame images from the `geoml-fused` bucket. `next.config.ts` lists `/api/image` in `localPatterns` to allow `next/image` to point at it.

- **`app/api/images/route.tsx`** — S3 listing route. Lists all objects at a given S3 prefix. Used by `Sequence` to discover the frame image set. Not relevant to this issue.

The Sequence frame images (`slices/Sequence/index.tsx:347`) use `next/image` with `src={getImageUrl(img.bucketImagePath)}` — `getImageUrl` resolves to `/api/image?bucketPath=...`. These go through the local proxy, which already handles caching. They still technically pass through `next/image`'s optimization pipeline (triggering Vercel transforms). Fix: add `unoptimized` prop to these `<Image>` components.

---

## Recommended approach: `@unpic/react`

`@unpic/react` is a drop-in replacement for `next/image`. It works by directly manipulating CDN URLs on the client — no proxy, no server transformation needed. For Prismic images (hosted on `images.prismic.io`, which is imgix-backed), `@unpic` automatically appends width/format/quality parameters to the Prismic URL itself. Zero extra requests, zero Vercel involvement.

**Why this over `sharp` + custom API route:**
- Prismic images already live on a transformation-capable CDN (imgix). Adding sharp on top is redundant.
- `@unpic/react` has identical props to `next/image` (`src`, `alt`, `fill`, `sizes`, `priority`, `quality`) — minimal diff.
- No new infrastructure (no S3 cache layer, no filesystem cache to manage on Vercel).

---

## Files to create / modify

### 1. Install `@unpic/react`

```bash
npm install @unpic/react
```

### 2. Replace `Image` import in all Category A files

In each of the 7 files listed under Category A, change:

```tsx
import Image from 'next/image';
```
to:
```tsx
import { Image } from '@unpic/react';
```

The `@unpic/react` `Image` component accepts the same core props (`src`, `alt`, `fill`, `sizes`, `priority`, `className`, `quality`). The swap is mechanical. Verify each usage compiles with no TypeScript errors.

**Files to update:**
- `components/ArticleHero.tsx`
- `components/ArticleNavigation.tsx`
- `components/RichText/index.tsx`
- `components/MediaRenderer.tsx`
- `slices/Sequence/index.tsx` (line 340 only — the background Prismic image)
- `slices/ArticleGridBlock/index.tsx`
- `slices/TwoColumns/index.tsx`

### 3. Add `unoptimized` to Sequence frame images

In `slices/Sequence/index.tsx` line 347, the `<Image>` component renders S3 frames via the local `/api/image` proxy. These are not Prismic URLs — `@unpic` will not know how to transform them. Since the proxy already serves with aggressive cache headers, just add `unoptimized` to bypass all optimization:

Before:
```tsx
<Image src={getImageUrl(img.bucketImagePath)} alt={img.filename} fill className="object-cover" priority={i === 0} quality={90} sizes="100vw" />
```

After:
```tsx
<Image src={getImageUrl(img.bucketImagePath)} alt={img.filename} fill className="object-cover" priority={i === 0} sizes="100vw" unoptimized />
```

Keep the import as `next/image` for this file since `@unpic` is used on line 340 (Prismic bg image) and `next/image` is used on line 347 (S3 frames). Use two named imports or keep `next/image` for the unoptimized case.

Actually, simpler: use `@unpic/react` `Image` on line 340, and use a plain `<img>` tag (or keep `next/image` with `unoptimized`) on line 347 since it's already proxied.

### 4. `next.config.ts` — clean up

Remove `remotePatterns` and `localPatterns` since they only existed to allow Vercel image optimization from those hostnames. `@unpic/react` does not use Next.js image config.

Before:
```ts
images: {
  remotePatterns: [...],
  localPatterns: [{ pathname: '/api/image' }],
},
```

After: remove the entire `images` block.

> **Note:** `cdn.prod.website-files.com` was added for Webflow images (NAT-11). After this change, Webflow images inside `.webflow-richtext` are rendered with `dangerouslySetInnerHTML` as plain `<img>` tags — they never go through `next/image` anyway. So this pattern is also no longer needed.

---

## What NOT to touch

- `app/api/image/route.tsx` — leave as-is. The S3 proxy is still used by `Sequence` and works correctly.
- `app/api/images/route.tsx` — leave as-is.
- `components/map/MarkerTooltip.tsx` — already has `unoptimized`, no change needed.
- `animations/SmoothScrolling.tsx` — do not modify.
- `Map3DClient.tsx` — do not touch.
- Prismic custom type schemas — do not touch.

---

## Implementation note

`@unpic/react` does not support a `fill` prop — it uses `layout: "fixed" | "constrained" | "fullWidth"` instead. Since all 7 Category A usages use `fill`, a drop-in swap was not possible.

**Actual implementation:** `unoptimized: true` set globally in `next.config.ts`. This eliminates all Vercel `/_next/image` transformation calls with zero component changes. `next/image` still provides lazy loading and LCP priority hints. Prismic's imgix CDN continues serving images from its own network.

## Acceptance criteria (from Linear issue)

- [x] Zero calls to Vercel's image transformation service
- [x] `next.config.ts` updated: `images: { unoptimized: true }`, `remotePatterns` and `localPatterns` removed
- [x] TypeScript: zero errors (`npx tsc --noEmit` clean)
- [ ] Article hero, article navigation thumbnails, rich text images, media renderer images, sequence background, grid block images, two-column images all render correctly in the browser
- [ ] `MarkerTooltip` map hover images continue to work (no change needed)
- [ ] `Sequence` frame animation continues to function (S3 images still load via `/api/image` proxy)
