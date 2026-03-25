# CONTEXT-NAT-44 — VideoSequence slice (video scrub instead of image frames)

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-44 only. Do not touch anything outside this scope.

---

## Goal

Create a new `VideoSequence` Prismic slice that scrubs an MP4 video with scroll — same pinned container, same GSAP text overlay system as `Sequence`, but the background is a single video file rather than a folder of JPEG frames fetched from S3.

Primary video: `https://geoml-fused.s3.us-west-2.amazonaws.com/images/natgeo_media/A_Anim9CuatroCienegas.mp4`

---

## Current state of files

These files already exist and are correct — do not recreate them:

| File | Status |
|---|---|
| `slices/VideoSequence/index.tsx` | ✅ Complete and working |
| `slices/VideoSequence/model.json` | ✅ Complete |
| `slices/index.ts` | ✅ `video_sequence` already registered |

**Two things still need to be done:**

1. **Remove a leftover debug `fetch` in `slices/Sequence/index.tsx`** (lines 170–189) — a previous agent injected a `fetch('http://127.0.0.1:7884/ingest/...')` call inside the scroll-lock `useEffect`. Delete the entire `// #region agent log` ... `// #endregion` block (lines 171–189). Do not touch anything else in that file.

2. **Fix a pre-existing TypeScript error in `slices/Sequence/index.tsx`** — `bgImage.url` (in the background image render) is typed as `string | null | undefined` but `next/image`'s `src` prop requires `string`. Add a `!` non-null assertion: `src={bgImage.url!}`. The surrounding `bgImage.url &&` guard makes this safe.

---

## Why a new slice, not a variation of `Sequence`

- `Sequence` has a completely different data pipeline (S3 listing, image preloading, frame-swap loop) — merging video into it would create a branchy component
- A standalone `VideoSequence` slice is isolated and simpler
- Consistent with the repo convention: slices are intentionally isolated (`CONTEXT.md`)

---

## Architecture decisions (lessons from implementation)

### ❌ Wrong: GSAP timeline tween for video currentTime

```js
// DO NOT DO THIS
tl.to(video, { currentTime: video.duration, ease: 'none' }, 0);
```

When combined with other tweens on the same timeline, this tween defaults to GSAP's 0.5-unit duration. Since the text overlay timeline spans 0–100 units, the video fully scrubs in the first 0.5% of scroll and then freezes. Looks like the video is stuck.

### ✅ Correct: drive currentTime from `onUpdate` — same pattern as Sequence's `updateFrame`

```js
onUpdate: (self) => {
  if (video.readyState >= 2 && isFinite(video.duration)) {
    video.currentTime = reverse
      ? video.duration * (1 - self.progress)
      : video.duration * self.progress;
  }
  // ...rest of onUpdate
}
```

`self.progress` (0–1) maps directly to the full video duration, across the entire scroll range. This mirrors exactly how `Sequence` calls `updateFrame(self.progress * totalFrames)`. The `scrub: TEXT_SCRUB_SEC` on the ScrollTrigger still smooths the text tween timeline playhead; `self.progress` in `onUpdate` reflects actual scroll position.

### Reverse field

When `reverse: true`, multiply by `(1 - self.progress)` instead of `self.progress`. No `fromTo` tween needed. The `reverse` field is a Boolean in `model.json` (default `false`).

### TypeScript: SliceComponentProps requires `id: string`

`SliceComponentProps<T>` (from `@prismicio/react`) requires `T` to satisfy `SliceLike`, which requires `id: string`. The local slice data interface must include `id: string`. Without it, the build fails with:

```
Property 'id' is missing in type '...' but required in type 'SliceLikeRestV2<string>'
```

### Loading state

No progress bar. Use `canplaythrough` + `loadeddata` events (both for robustness — `loadeddata` fires earlier):

```js
video.addEventListener('canplaythrough', onReady, { once: true });
video.addEventListener('loadeddata', onReady, { once: true });
```

Show a simple CSS spinner until `loaded = true`. No scroll blocking needed — the GSAP trigger simply isn't set up until `ready && loaded`.

### iOS touch unlock

Safari on iOS requires a user-gesture-adjacent `.play().pause()` before `currentTime` seeking works:

```js
useEffect(() => {
  const video = videoRef.current;
  if (!video) return;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouch) {
    video.play().catch(() => {});
    video.pause();
  }
}, []);
```

Run this in a `useEffect` with empty deps (fires once on mount, after the video element exists).

---

## Prismic schema — `slices/VideoSequence/model.json`

Slice id: `video_sequence`. Single variation `default`.

**Primary fields (in order):**

| Field | Type | Notes |
|---|---|---|
| `nav_title` | Text | Navigation label |
| `nav_icon` | Image 48×48 | Navigation icon |
| `video_url` | Text | Direct URL to the MP4 file |
| `reverse` | Boolean (default false) | Play video backward with scroll |
| `background_type` | Select `color\|image` default `color` | Background behind video |
| `background_color` | Color | Used when `background_type = color` |
| `background_image` | Image 1920×1080 | Used when `background_type = image` |
| `show_scroll_indicator` | Boolean default true | Swipe/scroll indicator |
| `text_items` | Group (repeat) | Text overlays, identical to Sequence |

`text_items` group fields are **identical** to `slices/Sequence/model.json` — `start_percentage`, `end_percentage`, `subtitle`, `title`, `description`, `horizontal_position`, `y_position`, `text_color`, `text_size`, `background_type`, `background_color`.

---

## What was reused from `Sequence`

- `textBandLayout()`, `nearestSnap01()`, `sectionIndexFromScrollProgress()` — copied verbatim
- `POSITIONS`, `BACKGROUNDS`, `ALIGNS`, `JUSTIFY` — copied verbatim
- `emitPinnedProgress()` callback — copied verbatim
- `pinnedscroll:progress` / `pinnedscroll:leave` custom events — drives nav indicator in `HorizontalScroll`
- Text section GSAP timeline (the `layout.forEach` block)
- Snap logic (Lenis `trySnap`)
- Text sections JSX (`.text-section-item` divs)
- Scroll indicator JSX
- Background image/color rendering
- `useHydrationReady` hook
- `getSequenceStrings` localization utility
- Band timing constants (`BAND_FADE_IN_FRAC`, etc.)
- Container height formula: `Math.max(2, sections.length + 1) * 100`vh

## What was NOT copied from `Sequence`

- Image fetching pipeline (`/api/images`, `/api/image`, `ImageData`, `imgRefs`, `loadCount`, `loadTotal`, `updateFrame`)
- Image preloading `useEffect` and progress bar
- Scroll-blocking `useEffect` (wheel/touchmove/keydown prevention)
- `isLightweight` mode and `skipToLightweight()`
- `s3_bucket_url` and `end_fade_out` schema fields
- The image frame render loop

---

## Files in scope

| File | Action |
|---|---|
| `slices/VideoSequence/index.tsx` | Already done ✅ |
| `slices/VideoSequence/model.json` | Already done ✅ |
| `slices/index.ts` | Already done ✅ |
| `slices/Sequence/index.tsx` | Remove debug fetch block (lines 170–189) + fix `bgImage.url!` |
| `app/api/images/`, `app/api/image/` | Do NOT touch |

---

## PG action required

After `model.json` is written, PG must open Slice Machine (`npm run slicemachine`), push the new slice, and redeploy before the slice appears in the Prismic editor.

---

## Pre-existing issue in `slices/Sequence/index.tsx` to clean up

A previous debugging agent injected a telemetry `fetch` call into the scroll-lock `useEffect`. It looks like this (lines ~171–189):

```js
// #region agent log
fetch('http://127.0.0.1:7884/ingest/67d49453-...', {
  method: 'POST',
  ...
}).catch(() => {});
// #endregion
```

**Delete the entire `#region agent log` block.** It fires on every scroll-lock effect evaluation and phones home to localhost. The surrounding `useEffect` logic (lenis start, wheel/touch blocking) is correct and must be preserved.

---

## Verification checklist

- [ ] Video scrubs smoothly with scroll on desktop Chrome, Safari, Firefox
- [ ] Video scrubs on iOS Safari (touch unlock is in place)
- [ ] `reverse: true` plays video backward as scroll advances
- [ ] Text sections fade in/out at correct scroll positions
- [ ] Snap logic snaps to text section midpoints after scroll stops
- [ ] `pinnedscroll:progress` events fire correctly (drives nav indicator in HorizontalScroll)
- [ ] Scroll indicator shows on first section, hides after
- [ ] Background color renders behind video
- [ ] `npm run build` passes with no TypeScript errors
- [ ] Debug fetch removed from `slices/Sequence/index.tsx`
