# CONTEXT-NAT-50 — Add 'fit' image behavior to HorizontalScroll timeline slice

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-50 only. Do not touch anything outside this scope.

---

## What to build

Update the `HorizontalScroll` slice so that when a timeline card's `image_fit` field is set to `'contain'`, the image:
- Uses `object-contain` (no clipping — the whole image is visible)
- Has a **black background** behind it (fills any letterboxing/pillarboxing areas)
- Is centered vertically and horizontally within its container
- Fits within the parent container without clipping any edge

This applies identically on mobile and desktop. Aspect ratio is always maintained.

---

## Current state

`slices/HorizontalScroll/index.tsx` already reads `image_fit` from the Prismic schema:

```ts
interface TimelineItem {
  // ...
  image_fit?: 'cover' | 'contain';
}
```

And applies it:

```ts
const imageFit = item.image_fit === 'contain' ? 'object-contain' : 'object-cover';
// ...
<PrismicNextImage field={item.image} fill className={imageFit} ... />
```

The `image_fit` Prismic field already exists in the slice schema (`Select: cover | contain`). **No Prismic schema change is needed.**

The bug: when `'contain'`, the image uses `object-contain` but the container behind it has `bg-black/30` (semi-transparent dark) rather than fully opaque black, causing the card's `#1a1a1a` background to bleed through. The centering is correct by default (`object-position: center center`).

---

## Fix

In `slices/HorizontalScroll/index.tsx`, update the image container to add `bg-black` when `image_fit === 'contain'`:

### Before

```tsx
<div className="relative w-full flex-1 min-h-0 bg-black/30">
  {item.image?.url && (
    <PrismicNextImage
      field={item.image}
      fill
      className={imageFit}
      sizes={`${cardWidth}px`}
      priority={i <= 2}
      fallbackAlt=""
    />
  )}
```

### After

```tsx
<div className={`relative w-full flex-1 min-h-0 ${imageFit === 'object-contain' ? 'bg-black' : 'bg-black/30'}`}>
  {item.image?.url && (
    <PrismicNextImage
      field={item.image}
      fill
      className={imageFit}
      sizes={`${cardWidth}px`}
      priority={i <= 2}
      fallbackAlt=""
    />
  )}
```

That's the entire change. `object-contain` already centers the image (`object-position` defaults to `center center`).

---

## No schema change required

The `image_fit` Select field already exists in the Prismic schema with `cover | contain` options. Do **not** add a new field or modify `customtypes/`.

---

## Files to modify

- `slices/HorizontalScroll/index.tsx` — update image container background class

## Files NOT to touch

- `customtypes/` — schema already has the field
- Any other component

---

## Done looks like

- [ ] Timeline cards with `image_fit = 'contain'` show the full image with a solid black background (no letterbox bleed)
- [ ] Timeline cards with `image_fit = 'cover'` (or unset) are unchanged — semi-transparent dark bg
- [ ] Image is centered vertically and horizontally in both cases
- [ ] Aspect ratio is maintained — no stretching
- [ ] Same behavior on mobile and desktop
- [ ] No TypeScript errors
