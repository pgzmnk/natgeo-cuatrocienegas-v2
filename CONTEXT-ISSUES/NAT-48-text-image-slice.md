# CONTEXT-NAT-48 — Create new 50/50 text-image Prismic slice

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-48 only. Do not touch anything outside this scope.

---

## What to build

A new Prismic slice named `TextImage` (or `text_image` in Prismic). It renders a full-viewport-height (100vh) section split 50/50 between a text column (left) and an image column (right).

One specific instance on the homepage should have the text: _"We tracked down photos from NatGeo magazine shot in 1995 to evidence the change…"_

---

## Visual design

### Desktop layout

```
┌─────────────────────┬──────────────────────┐
│                     │                      │
│  TEXT COLUMN        │  IMAGE COLUMN        │
│  black background   │  image covers 50%    │
│                     │  (object-cover)      │
│  description        │                      │
│  (rich text)        │                      │
│  — top aligned      │                      │
│                     │                      │
└─────────────────────┴──────────────────────┘
         100vw × 100vh
```

- **Left column:** black background, description rich text, anchored near top with generous padding (see padding section)
- **Right column:** image fills the container (`object-cover`, clips to fit the 50% × 100vh box), maintains aspect ratio within clip
- **Total height:** `100vh`

### Mobile layout

On mobile the text overlaps atop the image — the image becomes the full background and the text sits on top with a faded translucent grey background behind it:

```
┌─────────────────────────────────┐
│  image fills full width         │
│                                 │
│  ┌──────────────────────────┐   │
│  │  TEXT (faded grey bg)    │   │
│  │  description             │   │
│  └──────────────────────────┘   │
│                                 │
└─────────────────────────────────┘
         100vw × 100vh
```

- **Image:** full width, full height background (`object-cover`)
- **Text overlay:** positioned at the bottom or center with `background: rgba(50,50,50,0.7)` (faded grey with ~70% opacity), `border-radius` for softness, padding inside

---

## Prismic schema

Create `slices/TextImage/model.json` with these fields (variation: `default`):

| Field | Type | Notes |
|---|---|---|
| `description` | StructuredText | Rich text — the main text content |
| `image` | Image | The right-side image |

No other fields needed for the initial implementation. The homepage instance sets the description text in Prismic.

---

## Padding and spacing

Aim for Google Maps–style organic ratios — roomy but not excessive:
- Desktop: text column has `padding: clamp(3rem, 6vw, 5rem)` on all sides, content starts near the top
- Mobile text overlay: `padding: 1.5rem`, `margin: 1rem`, `border-radius: 12px`

---

## Text rendering

Use the `RichText` component:

```tsx
<RichText
  field={slice.primary.description}
  config={{
    textColor: '#ffffff',
    animated: false,
    maxWidth: '100%',
    headingFont: 'bamba',
    bodyFont: 'averia',
    sizeMode: 'article',
    headingMargins: true,
  }}
/>
```

Text alignment follows whatever is set in the Prismic rich text field (the component already respects this).

---

## Implementation

### Files to create

```
slices/TextImage/
├── index.tsx        # Slice component
├── model.json       # Prismic schema
└── mocks.json       # Mock data for slice simulator
```

### Register in slice registry

Add to `slices/index.ts`:
```ts
import TextImage from './TextImage';
export { TextImage };
// Add to components map: TextImage,
```

### Component sketch

```tsx
'use client';

import { SliceComponentProps } from '@prismicio/react';
import { Content, isFilled } from '@prismicio/client';
import { PrismicNextImage } from '@prismicio/next';
import RichText from '@/components/RichText';

export type TextImageProps = SliceComponentProps<Content.TextImageSlice>;

const TextImage: React.FC<TextImageProps> = ({ slice }) => {
  const hasImage = isFilled.image(slice.primary.image);

  return (
    <section
      className="relative w-full flex"
      style={{ height: '100vh' }}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
    >
      {/* ── LEFT: Text column (desktop) / overlay (mobile) ── */}
      <div className="
        relative z-10
        w-full md:w-1/2
        flex flex-col justify-start
        bg-black md:bg-black
        md:static absolute inset-0 md:inset-auto
      ">
        {/* Mobile: faded grey overlay behind text */}
        <div className="
          md:hidden absolute inset-0
          bg-[rgba(50,50,50,0.7)]
          rounded-xl m-4
        " />
        <div className="relative z-10 p-8 md:p-[clamp(3rem,6vw,5rem)] pt-[clamp(3rem,6vw,5rem)]">
          <RichText
            field={slice.primary.description}
            config={{
              textColor: '#ffffff',
              animated: false,
              maxWidth: '100%',
              headingFont: 'bamba',
              bodyFont: 'averia',
              sizeMode: 'article',
              headingMargins: true,
            }}
          />
        </div>
      </div>

      {/* ── RIGHT: Image column ── */}
      {hasImage && (
        <div className="hidden md:block relative w-1/2 h-full overflow-hidden">
          <PrismicNextImage
            field={slice.primary.image}
            fill
            className="object-cover"
            sizes="50vw"
            fallbackAlt=""
          />
        </div>
      )}

      {/* ── Mobile: full-bleed background image ── */}
      {hasImage && (
        <div className="md:hidden absolute inset-0 -z-10">
          <PrismicNextImage
            field={slice.primary.image}
            fill
            className="object-cover"
            sizes="100vw"
            fallbackAlt=""
          />
        </div>
      )}
    </section>
  );
};

export default TextImage;
```

> **Note:** The sketch above is a starting point. Adapt to the actual generated Prismic types once `model.json` is registered via Slice Machine.

---

## Slice Machine

Add this slice to the `home_page` custom type via `npm run slicemachine` UI. Do **not** edit `customtypes/home_page/index.json` directly.

---

## What NOT to touch

- `Map3DClient.tsx`
- `animations/SmoothScrolling.tsx`
- Any existing slice components
- `customtypes/` JSON files directly

---

## Done looks like

- [ ] `slices/TextImage/` exists with `index.tsx`, `model.json`, `mocks.json`
- [ ] Registered in `slices/index.ts`
- [ ] Desktop: 50/50 split — left text column (black bg), right image column (object-cover)
- [ ] Total height is `100vh`
- [ ] Mobile: image is full-bleed background, text overlays with `rgba(50,50,50,0.7)` faded grey backdrop
- [ ] Description accepts rich text and renders correctly (white text, averia/bamba fonts)
- [ ] Image aspect ratio maintained via `object-cover` (clips to fit)
- [ ] Padding follows organic ratios (clamp-based, not hardcoded px)
- [ ] No TypeScript errors
- [ ] Slice appears in Slice Machine simulator without crashing
