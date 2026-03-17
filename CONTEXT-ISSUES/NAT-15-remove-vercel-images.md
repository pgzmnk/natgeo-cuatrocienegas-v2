# CONTEXT-NAT-15 — Remove Vercel Image Optimization

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-15 only. Do not touch anything outside this scope.

---

## Problem

The free Vercel team (`pgzmnks-projects`) has exhausted 100% of its free-tier Image Optimization allowance (5,000 transformations). Additional image transformations will error. This is caused by Next.js `<Image>` and `<PrismicNextImage>` components routing images through Vercel's image optimization pipeline on every request.

---

## Goal

Replace all Next.js image optimization usage with direct `<img>` tags (or Prismic's raw URL with manual sizing), so zero image transformation requests flow through Vercel. Images should still render correctly — just without Vercel-side resizing.

---

## Affected files

Every file below uses either `next/image` (`<Image>`) or `@prismicio/next` (`<PrismicNextImage>`), both of which trigger Vercel transformations:

| File | Component(s) | Notes |
|---|---|---|
| `components/ArticleHero.tsx` | `<Image fill priority quality={90} />` | Hero background |
| `components/MediaRenderer.tsx` | `<Image fill sizes="100vw" />` | Shared media renderer used by many slices |
| `components/RichText/index.tsx` | `<Image fill sizes="..." />` | Embedded images in article rich text |
| `slices/Sequence/index.tsx` | `<Image fill quality={90} />` (×2) | Background image + frame images |
| `slices/HorizontalScroll/index.tsx` | `<PrismicNextImage fill sizes />` + `<img>` | Timeline card images |
| `slices/GalleryCarousel/index.tsx` | `<PrismicNextImage />` (×2) | Carousel thumbnails + lightbox |
| `slices/BeforeAfter/index.tsx` | `<PrismicNextImage fill />` (×2) | Before/after comparison images |
| `slices/TwoColumns/index.tsx` | `<Image />` | Slice image field |
| `slices/ArticleGridBlock/index.tsx` | `<Image />` | Grid block image field |

---

## Approach

### 1. Replace `<Image>` → `<img>` with `object-fit` CSS

For each `<Image fill ...>` usage, replace with a standard `<img>` tag:

```tsx
// Before
<Image src={src} alt={alt} fill className="object-cover" sizes="100vw" priority quality={90} />

// After
// eslint-disable-next-line @next/next/no-img-element
<img src={src} alt={alt} className="absolute inset-0 w-full h-full object-cover" />
```

The parent container must keep `position: relative` (it already does in all cases since `fill` requires it).

### 2. Replace `<PrismicNextImage>` → `<img>` using Prismic field URL

```tsx
// Before
<PrismicNextImage field={item.image} fill className="object-cover" sizes="..." />

// After
{item.image?.url && (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={item.image.url} alt={item.image.alt || ''} className="absolute inset-0 w-full h-full object-cover" />
)}
```

Prismic image URLs (`images.prismic.io`) already serve the original file — no extra query params needed. Do not append Prismic's `?auto=format` or `?w=` transformations (those would just add back Prismic's own CDN optimization, which is fine if needed later but keep it simple for now).

### 3. Remove unused imports

After replacing, remove `import Image from 'next/image'` and `import { PrismicNextImage } from '@prismicio/next'` from each file.

### 4. Suppress ESLint warnings

Add `// eslint-disable-next-line @next/next/no-img-element` above each `<img>` that replaced a Next.js `<Image>`, to suppress the `next/no-img-element` lint rule intentionally.

### 5. Update `next.config.ts` (optional cleanup)

The `images.remotePatterns` config can be removed or left as-is. Leaving it causes no harm. Remove it only if you want a clean config — verify nothing else depends on it first.

---

## Scope constraints

- **Do not** change layout structure, Tailwind classes, or scroll behaviour in any slice
- **Do not** change `Sequence`'s frame-loading logic — only swap the `<Image>` render call
- **Do not** change `Map3DClient` — it does not use Next.js Image
- **Do not** introduce a new shared image component — replace inline, per file
- **Do not** add Prismic image URL transformation params (`?w=`, `?h=`, `?auto=format`) — keep URLs raw for now
- The `<img>` in `HorizontalScroll/index.tsx:133` (SharePopup thumbnail) is already a plain `<img>` — leave it unchanged

---

## Testing checklist

After changes, manually verify in `npm run dev`:

- [ ] Home page loads without broken images
- [ ] `ArticleHero` shows background image correctly
- [ ] `GalleryCarousel` shows thumbnails and lightbox images
- [ ] `BeforeAfter` slider shows both images
- [ ] `HorizontalScroll` timeline card images load
- [ ] `TwoColumns` and `ArticleGridBlock` images load
- [ ] `Sequence` background image and frame images load
- [ ] Article rich text embedded images load
- [ ] No Vercel image optimization requests appear in Network tab (no `/_next/image?url=` requests)

---

## Future (not in scope for this issue)

- Evaluate self-hosted image optimization (e.g. Cloudflare Images, imgix, or Bunny.net)
- Add explicit width/height or `aspect-ratio` to replaced `<img>` elements for CLS improvement
- Re-enable Next.js Image with a non-Vercel provider if cost becomes an issue elsewhere
