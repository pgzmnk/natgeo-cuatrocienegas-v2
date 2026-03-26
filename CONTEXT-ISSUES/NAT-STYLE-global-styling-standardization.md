# CONTEXT: Global Styling Standardization

> **Purpose:** Principal-engineer reference for a full-codebase stylistic standardization pass.
> Covers every slice, layout component, and utility — documenting where values live today and proposing
> a top-down token/utility strategy. No functional changes; only visual consistency + resize resilience.
>
> **Date researched:** 2026-03-25 | **Commit:** 7364731 | **Branch:** main

---

## 1. What already exists as tokens

### 1.1 `app/globals.css` — `@theme` block (Tailwind v4 design tokens)

```css
/* Colors */
--color-turquoise: #3ED3D1
--color-beige:     #D0C8B4
--color-light-blue:#CADFE2
--color-dark-brown:#3E3320
--color-white:     #FFFFFF
--color-olive:     #596A42
--color-pink:      #FFE8E8
--color-background:#000000
--color-text:      #FFFFFF

/* Fonts */
--font-bamba-bold          → display / cinematic titles
--font-averia-serif-libre  → body copy
--font-boska               → serif accent
--font-switzer             → article headings / UI
--font-inter               → article body / UI captions
--font-poppins             → labels, metadata
--font-title               → alias for bamba-bold
--font-body                → alias for averia-serif-libre
```

### 1.2 `app/globals.css` — named utility classes

These exist but are **not used in any slice**:

| Class | Definition |
|---|---|
| `text-display` | `font-bamba-bold text-[6rem] font-bold leading-tight` |
| `text-heading` | `font-bamba-bold text-4xl md:text-5xl lg:text-6xl xl:text-7xl` |
| `text-subheading` | `font-bamba-bold text-2xl md:text-3xl lg:text-4xl xl:text-5xl` |
| `text-body` | `font-averia-serif-libre text-lg md:text-xl lg:text-2xl xl:text-3xl` |
| `text-caption` | `font-body text-sm text-gray-600` |
| `shadow-text` | `text-shadow: 0 2px 16px rgba(0,0,0,0.7), 0 1px 4px rgba(0,0,0,0.5)` |
| `will-change-transform` | `will-change: transform, opacity` |
| `tabular-nums` | `font-variant-numeric: tabular-nums` |

**Problem:** `text-display`, `text-heading`, etc. were defined but never adopted. All slices bypass them.

### 1.3 `config/typography.ts` — clamp-based type scales

Two scales exist for the `RichText` component to consume:

```ts
// TYPOGRAPHY_SIZES — article/prose context
h1: clamp(2rem,   4vw + 0.5rem, 3.5rem)
h2: clamp(1.75rem, 3vw + 0.5rem, 2.75rem)
h3: clamp(1.5rem,  2.5vw + 0.4rem, 2.25rem)
h4: clamp(1.25rem, 2vw + 0.3rem, 1.75rem)
h5: clamp(1.125rem,1.5vw + 0.25rem, 1.375rem)
h6: clamp(1rem,    1.25vw + 0.2rem, 1.125rem)
body: clamp(0.9375rem,1vw + 0.2rem, 1.0625rem)
small:clamp(0.8125rem,0.8vw + 0.15rem, 0.9375rem)

// TYPOGRAPHY_SIZES_DISPLAY — cinematic slices (Sequence, BlockSequence)
h1: clamp(3rem,  8vw + 1rem, 7rem)
h2: clamp(2.5rem,6vw + 0.8rem, 5.5rem)
h3: clamp(2rem,  5vw + 0.6rem, 4rem)
h4: clamp(1.75rem,4vw + 0.5rem, 3rem)
h5: clamp(1.5rem, 3vw + 0.4rem, 2.5rem)
h6: clamp(1.25rem,2.5vw + 0.3rem, 2rem)
body: clamp(1.125rem,2vw + 0.3rem, 1.75rem)
small:clamp(1rem, 1.5vw + 0.25rem, 1.375rem)
```

Also defines `TYPOGRAPHY_PRESETS`:
- `article`: switzer headings, inter body, `#1e1e1e`, `max-width: 65ch`
- `hero`: bamba headings, averia body, `#ffffff`, `max-width: 100%`
- `card`: switzer headings, inter body, `#1e1e1e`, `max-width: 100%`

### 1.4 `utils/textSizes.ts` — fluid size map keyed by Tailwind names

```ts
responsiveTextSizeMap: {
  xs:  clamp(0.75rem,  0.5rem + 1vw,   0.75rem)
  sm:  clamp(0.875rem, 0.6rem + 1.2vw, 0.875rem)
  base:clamp(1rem,     0.8rem + 1vw,   1.125rem)
  lg:  clamp(1.125rem, 0.9rem + 1.2vw, 1.25rem)
  xl:  clamp(1.125rem, 0.9rem + 1.5vw, 1.5rem)
  2xl: clamp(1.25rem,  1rem + 1.8vw,   1.875rem)
  ...up to 9xl
}
```

Used by: `getResponsiveTextSize(size)` utility function. Currently under-used.

---

## 2. Current padding / spacing patterns by component

### 2.1 Article-family slices — shared padding string

Five slices share the **identical** outer section padding pattern:

```
py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16
```

Affects: `ArticleHeaderBlock`, `ArticleGridBlock` (all variants), `TwoColumns` (both variants), `Iframe`.

This is the de-facto "article section" padding. It is copied verbatim — not sourced from a token.

### 2.2 Cinematic slices — no section padding

`Sequence`, `BlockSequence`, `HorizontalScroll`, `BeforeAfter`, `MediaScale`, `MediaOverlay` are full-bleed. They use `w-full` wrappers with internal text positioning:
- `BlockSequence` inner text: `px-8 md:px-12 lg:px-16 max-w-6xl`
- `Sequence` text overlays: `px-6 md:px-10 lg:px-16`
- `MediaOverlay` content: `px-4 sm:px-6 md:px-8 lg:px-12`
- `MediaScale` header: `py-12 px-4 sm:px-6 md:px-8 lg:px-12`

These are all slightly different. They follow a rough `4/6/8/12/16` step ladder but inconsistently.

### 2.3 Navbar

```
py-3 md:py-6
pl-3 lg:pl-6
pr-6 lg:pr-12
top-8 md:top-10 (home page)
top-2 md:top-4  (other pages)
```

The yellow banner uses `py-2.5 md:py-3 px-4`.
Logo height: `h-12`. Nav buttons: `w-12 h-12 rounded-xl`.

### 2.4 `FooterMap` slice

All inline styles (no Tailwind), with `clamp()` directly on `style={{}}`:
- Main hint text: `fontSize: clamp(3rem, 9.5vw, 6.25rem)`, `gap: clamp(0.85rem, 2.8vw, 1.65rem)`
- Right offset: `right: clamp(1.5rem, 5vw, 3rem)`
- Footer content padding: `padding: 3rem 2rem`
- CTA button padding: `padding: 1rem 2.75rem`, `borderRadius: 18px`
- Max width on footer text: `maxWidth: 800px`

### 2.5 `GalleryCarousel`

Mixed Tailwind + inline styles:
- Slide height: `h-[50vh] md:h-[75vh]`
- Desktop sidebar: `w-80 h-dvh` (fixed 320px wide)
- Mobile panel max height: `style={{ maxHeight: isShort && !expanded ? 56 : '45vh' }}`
- Desktop nav bar offset: `right-80` (matches sidebar width `w-80`)
- Small label text: raw `text-[10px]`, `text-[11px]`

---

## 3. Max-width inventory

| Token | Slices using it | Context |
|---|---|---|
| `max-w-[720px]` | ArticleHeaderBlock, ArticleGridBlock (text-only) | Narrow prose column |
| `max-w-[800px]` | FooterMap footer overlay | Inline style |
| `max-w-[1100px]` | ArticleGridBlock (3×), TwoColumns (2×), Iframe | Wide article layout |
| `max-w-4xl` (~896px) | MediaScale (center phrase), MediaOverlay content | Overlay text boxes |
| `max-w-5xl` (~1024px) | MediaScale (title), Sequence (center text) | Wide overlay titles |
| `max-w-2xl` (~672px) | Sequence (left/right text) | Narrow left/right text blocks |
| `max-w-6xl` (~1152px) | BlockSequence | Full-bleed phrase text |
| `65ch` | `TYPOGRAPHY_PRESETS.article` | Used by RichText config |
| None (full-bleed) | HorizontalScroll, BeforeAfter | No max-width constraint |

**Observation:** `max-w-[720px]` ≈ `max-w-2xl` (672px) and `max-w-[1100px]` ≈ `max-w-5xl` (1024px) but are implemented differently. No single consistent token for "article column width" or "wide layout width".

---

## 4. Aspect ratio inventory

| Value | Where | How set |
|---|---|---|
| `9/16` (portrait) | HorizontalScroll cards | JS constant `CARD_ASPECT_RATIO = 9/16`, inline `style={{ aspectRatio }}` |
| `16/9` (landscape) | MediaScale main media | Tailwind `aspect-video` |
| `16/9` conditional | MediaOverlay | `md:aspect-video` (mobile uses `min-h` instead) |
| `aspect-[16/9]` | TwoColumns one-column image | Tailwind arbitrary |
| `aspect-[4/5]` | TwoColumns two-column image | Tailwind arbitrary |
| `16/9` | ArticleGridBlock video embeds | Tailwind `aspect-video` |
| Dynamic from image | BeforeAfter, ArticleGridBlock cover | `width/height` from Prismic image metadata, inline `style={{ aspectRatio }}` |
| `16/9` | webflow-richtext videos | CSS `.w-richtext-figure-type-video` → `aspect-ratio: 16/9` |

---

## 5. Height / viewport unit inventory

| Value | Slices / Components | Purpose |
|---|---|---|
| `100dvh` | Sequence, HorizontalScroll, BlockSequence, BeforeAfter (inner pin), GalleryCarousel sidebar | Pinned scroll inner wrapper |
| `200vh` | HorizontalScroll, BlockSequence outer sections | Scroll travel distance |
| `300vh` | BeforeAfter outer section | Longer scroll travel |
| `min-height: ${n}vh` | Sequence outer (computed, min 140vh) | Dynamic per content length |
| `h-screen` | MediaScale empty-state, MediaOverlay empty-state | Fallback only |
| `h-[50vh] md:h-[75vh]` | GalleryCarousel slides | Fixed viewport fraction |
| `80vh` | Iframe container | Fixed |
| `45vh` | GalleryCarousel mobile panel | Inline style max-height |
| `--app-height: 100dvh` | `:root` CSS var | Mobile viewport fix |

**Note:** `100dvh` is used consistently for pinned wrappers. `h-screen` appears only in error/empty-state fallbacks. `--app-height` CSS variable is declared in globals.css but not used in components (components use `100dvh` directly or inline `'100dvh'`).

---

## 6. Z-index ladder (full codebase)

Fragmented across slices. No shared z-index token system.

| Value | Used by |
|---|---|
| `z-0` | Sequence bg layer, BlockSequence bg media |
| `z-10` | Sequence video, BlockSequence content, GSAP card active |
| `z-20` | Sequence text overlays, BeforeAfter labels, MediaOverlay content |
| `z-[25]` | Sequence progress bar |
| `z-30` | Sequence scroll indicator, BeforeAfter divider, HorizontalScroll arrows |
| `z-[60]` | Sequence caption nav portal |
| `z-[500]` | Sequence loading overlay |
| `z-[9999]` | Navbar header, GalleryCarousel modal overlay |
| `z-[10000]` | Navbar yellow banner; GSAP inline during GalleryCarousel transition |
| `z-[10002]` | GalleryCarousel sidebar, mobile panel, desktop nav bar |
| `z-[10003]` | GalleryCarousel close button |

---

## 7. Typography — actual usage in slices vs tokens

### 7.1 Slices using `RichText` (correct path — uses `config/typography.ts`)
- **Sequence:** `sizeMode: 'display'` → `TYPOGRAPHY_SIZES_DISPLAY`
- **BlockSequence:** `sizeMode: 'display'` → `TYPOGRAPHY_SIZES_DISPLAY`
- **BeforeAfter:** `font-averia-serif-libre`, `font-bamba-bold` via RichText
- **ArticleHeaderBlock:** `responsive: true`, `switzer`/`inter` fonts
- **ArticleGridBlock:** via RichText with font configs
- **TwoColumns:** via RichText for content; caption headings (`h2–h4`) rendered as HTML with raw pixel sizes

### 7.2 Slices bypassing RichText — raw hardcoded values

| Slice | Raw size | Context |
|---|---|---|
| `HorizontalScroll` | `text-lg sm:text-xl` | Year badge |
| `HorizontalScroll` | `text-xs sm:text-sm` | Description |
| `HorizontalScroll` | `font-poppins text-sm` | "Read more" link |
| `MediaScale` | `fontSize: 'clamp(1.5rem, 2.5vw + 0.5rem, 2rem)'` (inline) | Media title |
| `MediaScale` | `fontSize: 'clamp(0.875rem, 1vw + 0.25rem, 1rem)'` (inline) | Media subtitle |
| `TwoColumns` | `text-[20px]` | Caption h2 |
| `TwoColumns` | `text-[16px]` | Caption h3 |
| `TwoColumns` | `text-[14px]` | Caption h4 |
| `TwoColumns` | `text-[12px]` | Caption paragraph |
| `GalleryCarousel` | `text-[10px]`, `text-[11px]` | Meta label keys |
| `GalleryCarousel` | `text-xs`, `text-sm`, `text-lg` | Various metadata UI |
| `FooterMap` | `fontSize: clamp(3rem, 9.5vw, 6.25rem)` (inline) | Hero hint text |
| `Navbar` | `text-xs md:text-sm` | Banner text |
| `Navbar` | `text-2xl font-bold` | Fallback site title |

### 7.3 `text-display` / `text-heading` / `text-subheading` / `text-body` / `text-caption`

**Zero usage in any slice or component.** These utility classes exist in `globals.css` but are orphaned.

---

## 8. `RichText` component — typography config interface

`components/RichText/index.tsx` accepts font family, weight, size mode, and color config. It applies sizes from `config/typography.ts`:
- `sizeMode: 'display'` → `TYPOGRAPHY_SIZES_DISPLAY`
- Default → `TYPOGRAPHY_SIZES`
- `headingMargins: true` → overrides body size to `clamp(1rem, 1vw + 0.25rem, 1.125rem)`

This is the most principled typography path in the codebase. It is used correctly in Sequence, BlockSequence, ArticleHeaderBlock, ArticleGridBlock, TwoColumns (for body content). It is bypassed in HorizontalScroll, GalleryCarousel, MediaScale, FooterMap.

---

## 9. Article page layout

From `app/globals.css` — `.webflow-richtext`:

```css
padding: 4rem clamp(1.5rem, 8%, 4rem) 8rem;
max-width: 100%;
font-family: var(--font-averia-serif-libre);
color: var(--color-dark-brown);
line-height: 1.75;

h1: clamp(2rem,   4vw, 3rem)
h2: clamp(1.5rem, 3vw, 2.25rem)
h3: clamp(1.25rem,2.5vw, 1.75rem)
p:  clamp(1rem,   1.5vw, 1.2rem)
```

These clamp values differ from `TYPOGRAPHY_SIZES` in `config/typography.ts` — two separate scales for what is effectively the same article context.

---

## 10. Inline `style={{}}` audit — layout values

Most cinematic slices hardcode layout via `style={{}}`. These cannot be overridden by Tailwind and bypass the design system entirely.

| File | Line | Inline style value | Context |
|---|---|---|---|
| `HorizontalScroll` | 240 | `height: '200vh'` | Scroll container |
| `HorizontalScroll` | 241 | `height: '100dvh'` | Pin wrapper |
| `HorizontalScroll` | 245 | `width: cardWidth, aspectRatio: 0.5625, maxHeight: 'calc(100dvh - 160px)'` | Card container |
| `BlockSequence` | 173 | `height: '200vh'` | Scroll container |
| `BlockSequence` | 174 | `height: '100dvh'` | Pin wrapper |
| `Sequence` | 586 | `minHeight: \`${sectionVh}vh\``, `backgroundColor` | Dynamic scroll height |
| `Sequence` | 588 | `height: '100dvh'` | Pin wrapper |
| `BeforeAfter` | 84 | `aspectRatio: width/height` | Dynamic from image |
| `MediaScale` | 94 | `fontSize: 'clamp(1.5rem, 2.5vw + 0.5rem, 2rem)'` | Title |
| `MediaScale` | 104 | `fontSize: 'clamp(0.875rem, 1vw + 0.25rem, 1rem)'` | Subtitle |
| `Iframe` | 23 | `height: '80vh'` | Iframe container |
| `GalleryCarousel` | 334 | `maxHeight: isShort ? 56 : '45vh'` | Mobile panel |
| `ArticleDrawerContent` | 50-53 | `height: 180px`, `22px`, `70%`, `45%` | Loading shimmer bars |
| `FooterMap` | 236 | `position: absolute, inset: 0, width/height: 100%` | Map fill |
| `FooterMap` | 245-265 | All clamp values for hint text | Hero text |
| `FooterMap` | 287 | `padding: 3rem 2rem` | Footer overlay |
| `FooterMap` | 291 | `maxWidth: 800px` | Content constraint |
| `LandingPanel` | 100 | `padding: 16px 20px 20px` | Panel header |

---

## 11. Mobile vs desktop layout differences

### Responsive breakpoints used across the codebase

The codebase uses Tailwind's default breakpoints:
- `sm:` = 640px
- `md:` = 768px
- `lg:` = 1024px
- `xl:` = 1280px
- `2xl:` = 1536px (rare)

No custom breakpoints are defined.

### Key mobile differences per slice

| Slice | Mobile behavior | Desktop behavior |
|---|---|---|
| `HorizontalScroll` | `cardWidth = 340px` | `cardWidth = 480px` |
| `HorizontalScroll` | No aspect ratio override | `aspectRatio: 9/16` |
| `MediaOverlay` | `min-h-[60vh] sm:min-h-[50vh]` | `md:aspect-video md:min-h-0` |
| `GalleryCarousel` | `h-[50vh]` slides, bottom panel | `h-[75vh]` slides, right sidebar `w-80` |
| `Navbar` | `py-3`, `pl-3`, `top-2` | `md:py-6`, `lg:pl-6 pr-12`, `md:top-4` |
| `BeforeAfter` | `w-full` image wrapper | `md:w-3/4` |
| `ArticleGridBlock` | Single column, stacked | `md:grid-cols-2`, float-based layouts |
| `TwoColumns` | Single column | `lg:grid-cols-2` with stagger offset `lg:mt-32` |
| `BlockSequence` text | `px-8` | `md:px-12 lg:px-16` |

---

## 12. Standardization opportunity map

This section documents what a principled refactor would align. No implementation prescribed — scope each change as its own task.

### 12.1 Section padding — single CSS utility

All article-family slices already use the same string. It should become a named Tailwind utility in `globals.css`:

```css
@utility section-article {
  @apply py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16;
}
```

Currently copy-pasted into: ArticleHeaderBlock, ArticleGridBlock (4 renders), TwoColumns (2 renders), Iframe.

### 12.2 Cinematic inner-text padding — single CSS utility

The cinematic slices each have a slightly different horizontal padding for overlay text. They could converge on one step ladder:

```css
@utility section-cinematic-content {
  @apply px-6 sm:px-8 md:px-12 lg:px-16;
}
```

Currently: Sequence uses `px-6 md:px-10 lg:px-16`; BlockSequence uses `px-8 md:px-12 lg:px-16`; MediaOverlay uses `px-4 sm:px-6 md:px-8 lg:px-12`; MediaScale uses `px-4 sm:px-6 md:px-8 lg:px-12`.

### 12.3 Max-width tokens — add CSS variables

```css
@theme {
  --width-article-narrow: 45rem;   /* 720px — replaces max-w-[720px] */
  --width-article-wide: 68.75rem;  /* 1100px — replaces max-w-[1100px] */
  --width-article-prose: 65ch;     /* prose text column — TYPOGRAPHY_PRESETS.article */
}
```

Or as Tailwind v4 utilities:
```css
@utility article-narrow { max-width: var(--width-article-narrow); }
@utility article-wide   { max-width: var(--width-article-wide); }
```

### 12.4 Typography — adopt `text-heading` / `text-display` utilities

The `@utility text-display`, `text-heading`, etc. in `globals.css` are well-defined but unused. The refactor goal is for raw Tailwind font-size strings to be replaced by these where the context matches.

The main divergence is that these use **stepped breakpoint sizes** (`text-4xl md:text-5xl lg:text-6xl`) while `config/typography.ts` uses **fluid clamp values**. These are different approaches. `config/typography.ts` / `RichText` is the correct, more resize-resilient approach for body and content text. The `globals.css` utilities are better for fixed-context UI elements (nav, labels).

### 12.5 Z-index — add token layer

The z-index ladder is ad hoc. A token layer in `@theme` would prevent collisions:

```css
@theme {
  --z-slice-bg:       0;
  --z-slice-media:    10;
  --z-slice-content:  20;
  --z-slice-chrome:   30;
  --z-nav:            9999;
  --z-nav-banner:     10000;
  --z-modal:          10002;
  --z-modal-chrome:   10003;
}
```

### 12.6 `text-display` in `globals.css` — fix `text-[6rem]`

Currently:
```css
@utility text-display {
  @apply font-bamba-bold text-[6rem] font-bold leading-tight;
}
```

`text-[6rem]` is a fixed size. For a scrollytelling site, this should use the `TYPOGRAPHY_SIZES_DISPLAY.h1` clamp value (`clamp(3rem, 8vw + 1rem, 7rem)`) instead. The existing definition would overflow on mobile (375px wide × 6rem = ~90px font cramped in narrow width).

### 12.7 `GalleryCarousel` — replace pixel text sizes

`text-[10px]` and `text-[11px]` on metadata labels in GalleryCarousel are the only truly tiny values. These could align to `text-xs` (12px) or `text-[11px]` could be accepted as intentional micro-type for captions.

### 12.8 `TwoColumns` — replace raw pixel caption sizes

`text-[20px]`, `text-[16px]`, `text-[14px]`, `text-[12px]` on caption heading elements should align to Tailwind utilities: `text-xl`, `text-base`, `text-sm`, `text-xs` (or their clamp equivalents).

### 12.9 `HorizontalScroll` card dimensions — `CARD_WIDTH_DESKTOP`

`CARD_WIDTH_DESKTOP = 480` and `CARD_WIDTH_MOBILE = 340` are JS constants (not CSS). These are used in inline `style={{ width: cardWidth }}`. No CSS token can capture this today because Tailwind doesn't know the JS-driven window breakpoint. They remain as JS constants — document this intent.

### 12.10 `webflow-richtext` clamp values vs `TYPOGRAPHY_SIZES`

`globals.css` defines separate h1–p clamp values for `.webflow-richtext`. They are close but not identical to `TYPOGRAPHY_SIZES` in `config/typography.ts`. The prose scale (`TYPOGRAPHY_SIZES`) is the canonical one; `.webflow-richtext` should reference it (or they should be explicitly aligned as separate concerns — article-page prose vs article-drawer prose).

---

## 13. Files to change in a standardization pass

Ordered by surface area and risk:

| Priority | File | Change type |
|---|---|---|
| 1 | `app/globals.css` | Add `section-article`, `section-cinematic-content`, `article-narrow`, `article-wide` utilities; fix `text-display` size to use clamp; add z-index `@theme` vars |
| 2 | `slices/ArticleHeaderBlock/index.tsx` | Replace hardcoded padding string with `section-article`; replace `max-w-[720px]` with `article-narrow` |
| 3 | `slices/ArticleGridBlock/index.tsx` | Same padding + max-width token adoption |
| 4 | `slices/TwoColumns/index.tsx` | Same padding/max-width + replace `text-[20px/16px/14px/12px]` with Tailwind utilities |
| 5 | `slices/Iframe/index.tsx` | Same padding + `article-wide` |
| 6 | `slices/MediaOverlay/index.tsx` | Align to `section-cinematic-content` |
| 7 | `slices/MediaScale/index.tsx` | Move inline clamp font-size to `config/typography.ts` values or dedicated CSS vars |
| 8 | `slices/BlockSequence/index.tsx` | Align to `section-cinematic-content` |
| 9 | `slices/GalleryCarousel/index.tsx` | Replace `text-[10px]`, `text-[11px]` |
| 10 | `slices/FooterMap/index.tsx` | Move inline `style={{}}` values to CSS variables where possible |
| 11 | `slices/HorizontalScroll/index.tsx` | JS constants remain, document; align text utilities |
| 12 | `components/layout/Navbar.tsx` | Already consistent; review against final z-index tokens |

---

## 14. Do not change

- `Sequence` scroll math (`sectionVh`, `PROGRESS_SEG_WAVE_Y`) — these are functional values
- `HorizontalScroll` JS card width/aspect constants — driving GSAP scroll calculation
- `components/map/Map3DClient.tsx` — explicitly fragile per CONTEXT.md
- `public/theatre/*.json` — animation keyframes
- `animations/SmoothScrolling.tsx` — scroll integration
- Any Prismic custom type schemas
- `webflow-richtext` clamp values — these were carefully designed for the article page drawer context (see NAT-11, NAT-29, NAT-43)
