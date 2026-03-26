# Global Styling Standardization — Implementation Plan

## Overview

Introduce a top-down token/utility system for spacing, max-widths, typography, and z-index. Then adopt those tokens across all slices to eliminate hardcoded duplicates. **No functional or layout changes** — only consolidation of existing values into reusable tokens, plus minor font-size fixes for mobile resilience.

## Current State Analysis

- 8 occurrences of the same `py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16` padding string copy-pasted across 4 slice files
- 7 occurrences of `max-w-[1100px]` and 2 of `max-w-[720px]` — no token
- 4 cinematic slices use slightly different horizontal padding ladders
- `text-display` utility uses fixed `text-[6rem]` — overflows on mobile
- Z-index values span `0` to `10003` with no shared constants
- `TwoColumns` uses raw `text-[20px/16px/14px/12px]` instead of Tailwind utilities
- `GalleryCarousel` uses `text-[10px]` and `text-[11px]` — could be `text-[0.625rem]` and `text-[0.6875rem]`

### Key Discoveries (verified):
- `slices/ArticleHeaderBlock/index.tsx:28` — section padding
- `slices/ArticleGridBlock/index.tsx:216,283,314,356` — section padding (4×)
- `slices/TwoColumns/index.tsx:127,162` — section padding (2×)
- `slices/Iframe/index.tsx:20` — section padding
- `slices/ArticleHeaderBlock/index.tsx:30` — `max-w-[720px]`
- `slices/ArticleGridBlock/index.tsx:315` — conditional `max-w-[720px]`/`max-w-[1100px]`
- `slices/ArticleGridBlock/index.tsx:217,284,357` — `max-w-[1100px]`
- `slices/TwoColumns/index.tsx:129,164` — `max-w-[1100px]`
- `slices/Iframe/index.tsx:22` — `max-w-[1100px]`
- `slices/BlockSequence/index.tsx:199` — `px-8 md:px-12 lg:px-16`
- `slices/Sequence/index.tsx:611` — `px-6 md:px-10 lg:px-16`
- `slices/MediaOverlay/index.tsx:76` — `px-4 sm:px-6 md:px-8 lg:px-12`
- `slices/MediaScale/index.tsx:87,122` — `px-4 sm:px-6 md:px-8 lg:px-12`
- `slices/TwoColumns/index.tsx:68,78,88,98` — raw pixel text sizes
- `slices/GalleryCarousel/index.tsx:67,324,366` — raw pixel text sizes

## Desired End State

1. `globals.css` defines `section-article`, `section-cinematic-content`, `article-narrow`, `article-wide` utilities and z-index `@theme` vars
2. All article-family slices use `section-article` instead of the raw padding string
3. All article-family slices use `article-narrow` / `article-wide` instead of `max-w-[720px]` / `max-w-[1100px]`
4. Cinematic slices converge on `section-cinematic-content` for text overlay padding
5. `text-display` uses fluid clamp instead of fixed `6rem`
6. Raw pixel font sizes replaced with Tailwind standard utilities
7. Z-index `@theme` tokens defined; slices adopt them
8. `npm run build` passes with zero regressions

## What We're NOT Doing

- Changing any scroll math, GSAP animation values, or viewport height calculations
- Touching `Map3DClient.tsx`, `SmoothScrolling.tsx`, `theatre/*.json`, or Prismic schemas
- Changing `.webflow-richtext` styles (separate concern, see NAT-11/NAT-29/NAT-43)
- Modifying `HorizontalScroll` JS card width/aspect constants (GSAP-dependent)
- Changing `FooterMap` inline styles (all unique, no reuse opportunity)
- Restructuring the `RichText` component or `config/typography.ts` scale values

---

## Phase 1: Add CSS Tokens and Utilities to `globals.css`

### Overview
Add the foundation layer: new `@theme` variables and `@utility` classes. No slice files change yet.

### Changes Required:

#### 1. `app/globals.css`

**Add to `@theme` block** — width tokens and z-index tokens:

```css
@theme {
  /* existing color + font tokens ... */

  /* Layout widths */
  --width-article-narrow: 45rem;    /* 720px */
  --width-article-wide: 68.75rem;   /* 1100px */

  /* Z-index layers */
  --z-slice-bg: 0;
  --z-slice-media: 10;
  --z-slice-content: 20;
  --z-slice-progress: 25;
  --z-slice-chrome: 30;
  --z-overlay: 60;
  --z-loading: 500;
  --z-nav: 9999;
  --z-nav-banner: 10000;
  --z-modal: 9999;
  --z-modal-sidebar: 10002;
  --z-modal-chrome: 10003;
}
```

**Add new utilities** (after existing `@utility` blocks):

```css
@utility section-article {
  @apply py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16;
}

@utility section-cinematic-content {
  @apply px-6 sm:px-8 md:px-12 lg:px-16;
}

@utility article-narrow {
  max-width: var(--width-article-narrow);
}

@utility article-wide {
  max-width: var(--width-article-wide);
}
```

**Fix `text-display`** — replace fixed `text-[6rem]` with fluid clamp:

```css
@utility text-display {
  font-family: var(--font-bamba-bold);
  font-size: clamp(3rem, 8vw + 1rem, 7rem);
  font-weight: 700;
  line-height: 1.1;
}
```

### Success Criteria:

#### Automated Verification:
- [ ] `npm run build` succeeds (new utilities compile correctly)
- [ ] `npm run lint` passes

#### Manual Verification:
- [ ] Site loads and looks identical (no utilities are consumed yet)

---

## Phase 2: Adopt Tokens in Article-Family Slices

### Overview
Replace the 8 copy-pasted padding strings with `section-article`, and the `max-w-[720px]`/`max-w-[1100px]` strings with `article-narrow`/`article-wide`.

### Changes Required:

#### 1. `slices/ArticleHeaderBlock/index.tsx`
- **Line 28**: Replace `"w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16"` with `"w-full section-article"`
- **Line 30**: Replace `"mx-auto max-w-[720px]"` with `"mx-auto article-narrow"`

#### 2. `slices/ArticleGridBlock/index.tsx`
- **Lines 216, 283, 314, 356**: Replace the section padding string with `section-article` (keep `w-full` prefix)
- **Lines 217, 284, 357**: Replace `"max-w-[1100px] mx-auto"` with `"article-wide mx-auto"`
- **Line 315**: Replace conditional `${hasMedia ? 'max-w-[1100px]' : 'max-w-[720px]'}` with `${hasMedia ? 'article-wide' : 'article-narrow'}`

#### 3. `slices/TwoColumns/index.tsx`
- **Lines 127, 162**: Replace section padding string with `section-article`
- **Lines 129, 164**: Replace `"max-w-[1100px] mx-auto"` with `"article-wide mx-auto"`

#### 4. `slices/Iframe/index.tsx`
- **Line 20**: Replace section padding string with `section-article`
- **Line 22**: Replace `"max-w-[1100px] mx-auto"` with `"article-wide mx-auto"`

### Success Criteria:

#### Automated Verification:
- [ ] `npm run build` succeeds
- [ ] `npm run lint` passes

#### Manual Verification:
- [ ] ArticleHeaderBlock sections render with identical padding and max-width
- [ ] ArticleGridBlock sections (all 4 variants) render identically
- [ ] TwoColumns sections render identically (both one-column and two-column)
- [ ] Iframe sections render identically
- [ ] No visible spacing or width changes on mobile or desktop

---

## Phase 3: Align Cinematic Slice Content Padding

### Overview
Replace the slightly-different horizontal padding patterns in cinematic slices with the unified `section-cinematic-content` utility.

### Changes Required:

#### 1. `slices/BlockSequence/index.tsx`
- **Line 199**: Replace `px-8 md:px-12 lg:px-16` with `section-cinematic-content` in the className

Current: `` `max-w-6xl mx-auto px-8 md:px-12 lg:px-16 ${WEIGHTS[weight] || 'font-normal'}` ``
New: `` `max-w-6xl mx-auto section-cinematic-content ${WEIGHTS[weight] || 'font-normal'}` ``

#### 2. `slices/MediaOverlay/index.tsx`
- **Line 76**: Replace `px-4 sm:px-6 md:px-8 lg:px-12` with `section-cinematic-content`

Current: `` `absolute inset-0 w-full h-full flex ${positionClasses} z-20 px-4 sm:px-6 md:px-8 lg:px-12` ``
New: `` `absolute inset-0 w-full h-full flex ${positionClasses} z-20 section-cinematic-content` ``

#### 3. `slices/MediaScale/index.tsx`
- **Line 87**: Replace `px-4 sm:px-6 md:px-8 lg:px-12` with `section-cinematic-content`
- **Line 122**: Replace `px-4 sm:px-6 md:px-8 lg:px-12` with `section-cinematic-content`

#### 4. `slices/Sequence/index.tsx`
- **Line 611**: Replace `px-6 md:px-10 lg:px-16` with `section-cinematic-content`

Current: `` `absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]} px-6 md:px-10 lg:px-16` ``
New: `` `absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]} section-cinematic-content` ``

### Visual impact note:
- **BlockSequence**: gains `sm:px-8` step (was jumping from `px-8` directly to `md:px-12`). Minimal visual change.
- **MediaOverlay & MediaScale**: mobile padding increases from `px-4` to `px-6`. Slightly more breathing room on small screens.
- **Sequence**: gains `sm:px-8` step; `md:` padding changes from `px-10` to `md:px-12` (2.5rem→3rem, 8px increase). Very subtle.

### Success Criteria:

#### Automated Verification:
- [ ] `npm run build` succeeds
- [ ] `npm run lint` passes

#### Manual Verification:
- [ ] BlockSequence text overlay padding looks consistent
- [ ] MediaOverlay text has appropriate padding on mobile (slightly more than before)
- [ ] MediaScale title/content sections have consistent padding
- [ ] Sequence text overlays maintain proper positioning
- [ ] All cinematic slices have visually harmonized horizontal padding

---

## Phase 4: Replace Raw Pixel Font Sizes

### Overview
Replace hardcoded arbitrary pixel font sizes with standard Tailwind utilities.

### Changes Required:

#### 1. `slices/TwoColumns/index.tsx`
- **Line 68**: Replace `text-[20px]` with `text-xl` (20px → 20px — exact match)
- **Line 78**: Replace `text-[16px]` with `text-base` (16px → 16px — exact match)
- **Line 88**: Replace `text-[14px]` with `text-sm` (14px → 14px — exact match)
- **Line 98**: Replace `text-[12px]` with `text-xs` (12px → 12px — exact match)

#### 2. `slices/GalleryCarousel/index.tsx`
- **Line 67**: Replace `text-[10px]` with `text-[0.625rem]` (rem-based for consistency)
- **Line 324**: Replace `text-[11px]` with `text-[0.6875rem]`
- **Line 366**: Replace `text-[11px]` with `text-[0.6875rem]`

### Success Criteria:

#### Automated Verification:
- [ ] `npm run build` succeeds
- [ ] `npm run lint` passes

#### Manual Verification:
- [ ] TwoColumns caption headings render at identical sizes
- [ ] GalleryCarousel metadata labels render at identical sizes

---

## Phase 5: Adopt Z-Index Tokens

### Overview
Replace hardcoded z-index arbitrary values with the `@theme` token variables.

### Changes Required:

#### 1. `slices/Sequence/index.tsx`
- **Line 673**: Replace `z-[25]` with `z-[var(--z-slice-progress)]`
- **Line 725**: Replace `z-[60]` with `z-[var(--z-overlay)]`
- **Line 759**: Replace `z-[500]` with `z-[var(--z-loading)]`

#### 2. `slices/GalleryCarousel/index.tsx`
- **Line 295**: Replace `z-[9999]` with `z-[var(--z-modal)]`
- **Line 303**: Replace `z-[10003]` with `z-[var(--z-modal-chrome)]`
- **Line 312**: Replace `z-[10002]` with `z-[var(--z-modal-sidebar)]`
- **Line 334**: Replace `z-[10002]` with `z-[var(--z-modal-sidebar)]`
- **Line 379**: Replace `z-[10002]` with `z-[var(--z-modal-sidebar)]`

#### 3. `components/layout/Navbar.tsx`
- **Line 71**: Replace `z-[10000]` with `z-[var(--z-nav-banner)]`
- **Line 90**: Replace `z-[9999]` with `z-[var(--z-nav)]`

#### 4. `components/ScrollProgressBar.tsx`
- **Line 90**: Replace `z-[100]` with `z-[var(--z-overlay)]` (closest appropriate layer)

#### 5. `components/SharePopup.tsx`
- **Line 89**: Replace `z-[100]` with `z-[var(--z-overlay)]`

### Success Criteria:

#### Automated Verification:
- [ ] `npm run build` succeeds
- [ ] `npm run lint` passes

#### Manual Verification:
- [ ] Navbar renders above all content, yellow banner above navbar
- [ ] GalleryCarousel modal opens above everything, close button clickable
- [ ] Sequence progress bar, caption nav, and loading overlay layer correctly
- [ ] ScrollProgressBar visible during scroll
- [ ] SharePopup appears above content when triggered

---

## Testing Strategy

### Automated:
- `npm run build` — ensures all Tailwind utilities compile correctly
- `npm run lint` — catches any syntax issues

### Manual Testing Steps:
1. Load home page — verify all slices render identically to before
2. Resize browser from 375px to 1920px — verify no layout breaks
3. Navigate to an article page — verify ArticleHeaderBlock, ArticleGridBlock, TwoColumns, Iframe spacing
4. Trigger GalleryCarousel modal — verify z-index layering
5. Check Sequence slice — verify text overlay padding and progress bar visibility
6. Check BlockSequence — verify text centering and padding
7. Check MediaOverlay — verify text positioning with new padding
8. Check Navbar — verify it renders above all slices

## Performance Considerations

No performance impact. CSS utilities compile to the same output as the raw classes they replace. Z-index CSS variables add negligible overhead.

## References

- Research document: `CONTEXT-ISSUES/NAT-STYLE-global-styling-standardization.md`
- Architecture context: `CONTEXT.md`
