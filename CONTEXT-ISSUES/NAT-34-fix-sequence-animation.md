# CONTEXT-NAT-34 — Fix sequence slice animation

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-34 only. Do not touch anything outside this scope.

---

## Goal

Rewrite the Sequence slice from scratch. The current implementation uses a custom scroll-hijacking hook (`usePinnedScroll`) that is buggy and overly complex. Replace it with a straightforward GSAP ScrollTrigger-based approach using basic primitives.

---

## Current implementation — what to learn from

### File: `slices/Sequence/index.tsx` (407 lines)

**What it does:**
- Fetches image sequence from S3 via `/api/images` and `/api/image` endpoints
- Preloads first 20 images, shows progress bar, blocks scroll until loaded
- Displays frame-by-frame images (opacity swap) synced to scroll
- Overlays text sections from Prismic `text_items` group with animated text transitions
- Uses `usePinnedScroll` hook for custom scroll-snap navigation between text sections
- Uses `SplitText` for line-by-line text reveal animations with manual DOM mask wrappers

**Pros to preserve:**
- Image fetching pattern (`/api/images` + `/api/image` endpoints) — keep this
- Prismic data model and `TextSection` interface — keep the same fields
- Loading state with progress bar — keep this UX
- Scroll indicator (swipe/scroll icon) — keep
- Lightweight mode via `?mode=lightweight` — keep
- Background type support (color/image) — keep
- Text positioning (left/center/right, y-position) — keep
- Text background types (transparent/color/glassmorphism) — keep
- `RichText` component usage for subtitle/title/description — keep

**Cons to eliminate:**
1. **`usePinnedScroll` hook** (`hooks/usePinnedScroll.ts`, 275 lines) — custom scroll hijacking with complex state machine (enter/exit/reenter/exiting/exited), wheel accumulation, touch gesture handling, module-level `activeSection` global. This is the primary source of bugs.
2. **`SplitText` + manual DOM manipulation** (`utils/splitTextUtils.ts`) — creates mask wrapper divs manually for line-by-line overflow animations. Overly complex for the desired behavior.
3. **`useLayoutEffect` that blocks scroll unconditionally** — runs on mount before images even start loading, blocking the entire page.
4. **Manual timeline management** — `navigate()`, `fadeIn()`, `fadeOut()` each kill/create timelines manually, leading to race conditions.
5. **Frame-to-text coupling** — text sections map to image frame percentages (`startPercentage`/`endPercentage`), making the image scrub and text transitions interdependent in a fragile way.

---

## Desired behavior (from ticket)

1. First text section is visible on entry
2. As user scrolls, current text fades/slides out
3. After a brief pause (empty screen), next text fades/slides in
4. Image frames scrub with scroll progress (independent of text snapping)
5. Use basic GSAP ScrollTrigger with `scrub` — no custom scroll interception

---

## Implementation approach

### Strategy: ScrollTrigger scrub timeline

Replace the custom `usePinnedScroll` approach with a single GSAP timeline driven by ScrollTrigger `scrub`. The container is tall enough to create scroll distance. Text transitions and image frame scrubbing are both placed on the same scrubbed timeline at the correct positions.

### Key changes

#### 1. `slices/Sequence/index.tsx` — full rewrite
- **Keep:** image fetching, preloading, loading UI, Prismic data parsing, `TextSection` interface, error state, lightweight mode, scroll indicator, background rendering, `RichText` usage
- **Remove:** all imports/usage of `usePinnedScroll`, `SplitText`, `splitTextUtils`, `useHydrationReady` (evaluate if still needed)
- **New animation approach:**
  - Single ScrollTrigger pinning `innerRef` with `scrub: true`
  - Container height: `${(sections.length + 1) * 100}vh` (enough scroll distance for all sections)
  - Timeline label positions calculated from `startPercentage`/`endPercentage`
  - For each text section: fade in (opacity 0→1, y offset) at start%, hold, fade out (opacity 1→0, y offset) at end%
  - For image frames: tween `frame.current` from 0 to totalFrames-1 across full timeline, with `onUpdate` to swap opacity
  - No SplitText — use simple opacity + translateY on the whole text block

#### 2. Do NOT change
- `slices/Sequence/model.json` — Prismic schema stays identical
- `/api/images` and `/api/image` endpoints
- `utils/sequenceLocalization.ts`
- `components/RichText/index.tsx`
- Any other slices
- `animations/SmoothScrolling.tsx`

#### 3. May still need
- `useHydrationReady` — evaluate; may still be useful to delay GSAP init until fonts load
- The scroll-blocking during preload — keep but simplify (just the loading overlay, no `useLayoutEffect` body overflow hack)

---

## Prismic data model (do not change)

The `text_items` group fields that drive text sections:
- `start_percentage` / `end_percentage` (Number) — when text appears/disappears in scroll progress
- `subtitle` / `title` / `description` (StructuredText)
- `horizontal_position` (Select: left | center | right)
- `y_position` (Number: -100 to 100)
- `text_color` (Color)
- `text_size` (Select: small | medium | large)
- `background_type` (Select: transparent | color | glassmorphism)
- `background_color` (Color)

Primary fields:
- `s3_bucket_url` (Text) — path to image sequence in S3
- `background_type` (Select: color | image), `background_color` (Color), `background_image` (Image)
- `show_scroll_indicator` (Boolean)
- `end_fade_out` (Boolean)
- `nav_title` (Text), `nav_icon` (Image)

---

## Files in scope

| File | Action |
|---|---|
| `slices/Sequence/index.tsx` | Full rewrite |
| `hooks/usePinnedScroll.ts` | Do NOT delete (may be used by other slices) — just stop importing it in Sequence |
| `utils/splitTextUtils.ts` | Do NOT delete — just stop importing it in Sequence |

---

## Verification

- Text sections appear/disappear on scroll with a brief gap between them
- Image frames scrub smoothly with scroll progress
- Loading bar still works, images preload before animation starts
- Works on mobile (touch scroll) without custom touch handling
- No scroll blocking/hijacking — Lenis continues to work normally
- Scroll indicator shows on first section
- Background color/image still renders
- Lightweight mode still works
- `npm run build` passes
