# CONTEXT-NAT-50 — HorizontalScroll: solid black bg for `image_fit = contain`

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-50 only. Do not touch anything outside this scope.

---

## Goal

Update the `HorizontalScroll` timeline slice so that when `image_fit` is `'contain'`, the image container uses a **solid black background** instead of `bg-black/30` (semi-transparent), preventing the card's `#1a1a1a` background from bleeding through the letterboxed areas.

---

## Current behaviour with `contain`

- Uses `object-contain` ✓
- Container has `bg-black/30` (semi-transparent) — letterbox/pillarbox areas show the card's dark background through the transparency ✗

---

## Desired behaviour with `contain`

- `object-contain` (image never clipped — full image always visible) ✓
- Solid `bg-black` behind the image (letterbox/pillarbox areas are fully black) ✓
- Centered vertically and horizontally (`object-center` — already the default) ✓
- Aspect ratio maintained — no stretching ✓
- Same behaviour on mobile and desktop ✓

---

## The `image_fit` field

The Prismic field already exists on the `HorizontalScroll` slice:
- Type: `Select`
- Options: `cover | contain`
- **No schema change needed**

---

## Fix

**File:** `slices/HorizontalScroll/index.tsx`

Find the image container div that currently has `bg-black/30`. Conditionally apply `bg-black` vs `bg-black/30` based on `image_fit`:

```tsx
// Before (approximate):
<div className="... bg-black/30 ...">
  <Image className={`object-${item.image_fit ?? 'cover'}`} ... />
</div>

// After:
<div className={`... ${item.image_fit === 'contain' ? 'bg-black' : 'bg-black/30'} ...`}>
  <Image className={`object-${item.image_fit ?? 'cover'}`} ... />
</div>
```

This is a single conditional class change — minimal risk.

---

## What NOT to touch

- Scroll/GSAP animation logic in `HorizontalScroll`
- `CARD_WIDTH_MOBILE`, `CARD_WIDTH_DESKTOP`, `CARD_ASPECT_RATIO`
- Any other slice components
- `animations/SmoothScrolling.tsx`
- Prismic schema (`customtypes/` or `model.json`)

---

## Verification

- [ ] A card with `image_fit = contain` shows fully black letterbox/pillarbox areas (no bleed-through)
- [ ] A card with `image_fit = cover` is visually unchanged (image clips to fill card as before)
- [ ] No layout changes on mobile or desktop
- [ ] `npm run build` passes with no TypeScript errors
