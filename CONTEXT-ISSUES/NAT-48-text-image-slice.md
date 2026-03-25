# CONTEXT-NAT-48 — Create new slice: 50/50 text-image

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-48 only. Do not touch anything outside this scope.

---

## Goal

Create a new Prismic slice `TextImage` — a full-viewport-height (`100vh`) section split 50/50 between a text column and an image column.

---

## Prismic fields

| Field | Type |
|---|---|
| `description` | StructuredText (rich text) |
| `image` | Image |

No other fields. No variations needed at this stage.

---

## Layout

### Desktop (50/50 split, 100vh)

- Left 50%: black background, `description` rich text anchored near the **top** of the column
- Right 50%: image fills the column via `object-cover` (clips to fit — aspect ratio maintained within clip)
- Total height: `100vh`

### Mobile (full-bleed background + overlay)

- Image becomes the **full-bleed background** (`100vw × 100vh`, `object-cover`)
- Text overlaps on top with:
  - Background: `rgba(50, 50, 50, 0.7)`
  - `border-radius: 12px`
  - Padding inside the overlay box

---

## Text rendering

Use the existing `RichText` component with these config props:

```tsx
<RichText
  field={slice.primary.description}
  config={{
    animated: false,
    textColor: '#ffffff',
    headingFont: 'bamba',
    bodyFont: 'averia',
  }}
/>
```

Text alignment follows whatever is set in the Prismic rich text — do not override.

---

## Padding

- Desktop: `clamp(3rem, 6vw, 5rem)` on the text column
- Mobile overlay: `1.5rem` inside the overlay box

---

## Registration

1. Create the slice component at `slices/TextImage/index.tsx`
2. Register in `slices/index.ts`
3. Add to `home_page` custom type via Slice Machine (`npm run slicemachine`) — do **not** edit `customtypes/` JSON directly

---

## Reference Prismic content

One homepage instance should have description text:
> *"We tracked down photos from NatGeo magazine shot in 1995 to evidence the change…"*

This is for content entry in Prismic, not hardcoded in the component.

---

## What NOT to touch

- Any existing slice components
- `animations/SmoothScrolling.tsx`
- `Map3DClient.tsx`
- `customtypes/` JSON files directly (use Slice Machine)

---

## Verification

- [ ] Slice renders at `100vh` on desktop with left text column and right image column (50/50)
- [ ] Image uses `object-cover` — no stretching, fills right column
- [ ] Mobile: image is full-bleed background, text is overlaid with semi-transparent `rgba(50,50,50,0.7)` card
- [ ] `RichText` renders with white text, Bamba headings, Averia body, no animation
- [ ] Slice is registered and appears in Slice Machine / Prismic custom type for `home_page`
- [ ] `npm run build` passes with no TypeScript errors
