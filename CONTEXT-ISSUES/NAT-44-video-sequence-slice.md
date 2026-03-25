# CONTEXT-NAT-44 — Sequence slice: clean rewrite (video scrub, no debug logging)

> Read CONTEXT.md before this file.
> This file scopes the work for NAT-44 only. Do not touch anything outside this scope.

---

## Goal

`slices/Sequence/index.tsx` works but has accumulated:
- Multiple `#region agent log` / `#endregion` debug blocks that `fetch()` to `localhost:7884`
- Module-level debug vars (`_dbgScrubLogAt`, `_dbgScrubEarlyN`)
- A `dbgScrollTriggerUpdate` closure inside `useGSAP` that also logs to localhost
- A `useEffect` that listens to `seeking` / `seeked` events purely for debug logging
- 16 tuning constants spread across 5 concerns, several in coarse/fine pairs that overlap

**The task: rewrite `slices/Sequence/index.tsx` from scratch**, stripping all debug code and consolidating the configuration while preserving every piece of real functionality described in this file.

Do not touch `model.json`, `slices/index.ts`, or any file outside `slices/Sequence/index.tsx`.

---

## Files in scope

| File | Action |
|---|---|
| `slices/Sequence/index.tsx` | Full rewrite — strip debug, simplify config |
| Everything else | Do NOT touch |

---

## Current model.json fields (reference — do not change)

**Primary fields used by the component:**

| Field | Type | Component uses it for |
|---|---|---|
| `nav_title` | Text | `data-nav-title` attribute on `<section>` |
| `nav_icon` | Image | `data-nav-icon` attribute on `<section>` (url only) |
| `video_url` | Text | `<video src>`, triggers load/scrub |
| `reverse` | Boolean | When true: `currentTime = duration * (1 - progress)` |
| `background_type` | Select `color\|image` | Chooses background layer |
| `background_color` | Color | CSS `backgroundColor` on container + loading overlay |
| `background_image` | Image | Rendered behind video when `background_type = image` |
| `show_scroll_indicator` | Boolean | Shows/hides swipe/scroll arrow |
| `text_items` (Group) | repeat | Text overlays, see below |

**`text_items` group fields:**

| Field | Component uses it for |
|---|---|
| `start_percentage` | Sort order only (items sorted ascending by this) |
| `end_percentage` | **NOT USED** — band timing is computed from count, not these values |
| `subtitle` / `title` / `description` | RichText rendering |
| `horizontal_position` | `left \| center \| right` layout and text alignment |
| `y_position` | `top: (50 - y_position/2)%` on the overlay wrapper |
| `text_color` | Color for all text in the section |
| `text_size` | **NOT USED** — field exists in schema but nothing reads it at render time |
| `background_type` | `transparent \| color \| glassmorphism` backdrop class on overlay |
| `background_color` | Overlay background when `background_type = color` (at 70% opacity: `${color}B3`) |

> `end_percentage` and `text_size` are dead fields in the component — do not add logic for them.
> `end_fade_out` (also in schema) is likewise dead — do not add logic for it.

---

## Architecture: the real parts that must work

### 1. Video scrub

Drive `video.currentTime` from `ScrollTrigger.onUpdate` — NOT from a GSAP tween on the video element.

```ts
// Correct scrub function
function scrubVideo(video: HTMLVideoElement, progress: number, reverse: boolean) {
  // readyState >= 1 (HAVE_METADATA) is enough — do NOT require >= 2.
  // After assigning currentTime, readyState often drops back to 1 while seeking.
  // Requiring >= 2 stalls scrub and causes long black regions on iOS.
  if (!isFinite(video.duration) || video.duration <= 0 || video.readyState < 1) return;
  // Trim a few frames off the EOF to avoid black frames at end of file.
  const SKIP_SEC = 5 / 30; // 5 frames at 30fps ≈ 0.167s
  const span = Math.max(0, video.duration - Math.min(SKIP_SEC, video.duration * 0.45));
  video.currentTime = reverse ? (1 - progress) * span : progress * span;
}
```

Call this inside every `onUpdate` callback. Also call it in a double-`requestAnimationFrame` immediately after `ScrollTrigger.refresh()` to seed the first frame.

### 2. Loading state and scroll lock

```ts
// Set loaded=true when video metadata arrives
video.addEventListener('loadeddata', () => setLoaded(true), { once: true });
video.addEventListener('canplaythrough', () => setLoaded(true), { once: true });

// Block scroll while loading
useScrollLock(!!videoUrl && !loaded);          // DOM: body overflow hidden
useEffect(() => {                               // Lenis: stop/start
  if (!videoUrl || loaded) return;
  window.lenis?.stop();
  return () => window.lenis?.start();
}, [videoUrl, loaded]);
```

`useScrollLock` is at `@/hooks/useScrollLock`. It sets `document.body.style.overflow = 'hidden'`, `touchAction = 'none'`, and adds `wheel`/`touchmove` preventDefault listeners.

If there is no `videoUrl`, call `setLoaded(true)` immediately on mount so the component doesn't wait forever.

### 3. Post-load scroll alignment

After the video loads, the page might have been scrolled during the loading overlay. Snap back to the slice top and refresh ScrollTrigger in a double-rAF so layout has settled:

```ts
useEffect(() => {
  if (!loaded || !videoUrl) return;
  const el = containerRef.current;
  if (!el) return;
  const y = el.offsetTop;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.lenis?.scrollTo(y, { immediate: true });
    ScrollTrigger.refresh();
  }));
}, [loaded, videoUrl]);
```

### 4. iOS touch unlock

Safari requires a `.play()/.pause()` before `currentTime` seeking works on touch devices:

```ts
useEffect(() => {
  const video = videoRef.current;
  if (!video) return;
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    video.play().catch(() => {});
    video.pause();
  }
}, []);
```

### 5. GSAP timeline + text overlay bands

The GSAP timeline spans 0–100 units. For `n` text sections, divide into `n` equal bands. Each band has a fade-in, a visible hold, and a fade-out:

```ts
const FADE_IN_FRAC = 0.12;        // fraction of band width for fade-in
const FADE_OUT_START_FRAC = 0.72; // where fade-out starts within band
const FADE_OUT_FRAC = 0.20;       // fade-out duration (capped at 0.98 of band)

function computeBands(n: number) {
  const W = 100 / n;
  return Array.from({ length: n }, (_, i) => {
    const start = i * W;
    const fadeOutStart = start + W * FADE_OUT_START_FRAC;
    const fadeOutEnd = Math.min(start + W * 0.98, fadeOutStart + W * FADE_OUT_FRAC);
    return {
      start,
      fadeInDur: W * FADE_IN_FRAC,
      fadeOutStart,
      fadeOutDur: fadeOutEnd - fadeOutStart,
      snap01: (start + W * 0.42) / 100,       // snap target (0–1)
      snapZoneStart01: (start + W * FADE_IN_FRAC) / 100,  // only snap while text is visible
      snapZoneEnd01: fadeOutStart / 100,
    };
  });
}
```

Initial GSAP set: section 0 starts visible (`autoAlpha: 1, y: 0`), all others hidden (`autoAlpha: 0, y: 32`).

Timeline tweens per band:
- Band 0: only a fade-out (`tl.to(el, { autoAlpha: 0, y: -36, duration: fadeOutDur, ease: 'power3.in' }, fadeOutStart)`)
- Band i>0: `tl.set(el, { autoAlpha: 0, y: 32 }, 0)` + `tl.fromTo(el, { autoAlpha: 0, y: 32 }, { autoAlpha: 1, y: 0, duration: fadeInDur, ease: 'power3.out' }, start)` + fade-out same as band 0

End the timeline with `tl.to({}, { duration: 0.001 }, 100)` so GSAP knows the full length.

### 6. Snap logic (zone-based)

Only snap when the current progress falls inside a band's readable zone (after fade-in, before fade-out starts). This prevents snapping mid-transition:

```ts
function snapZoneIndex(p: number, bands: Band[]): number | null {
  for (let i = 0; i < bands.length; i++) {
    if (p >= bands[i].snapZoneStart01 && p <= bands[i].snapZoneEnd01) return i;
  }
  return null;
}

const trySnap = () => {
  if (!lenis || snapping) return;
  const st = tl.scrollTrigger;
  if (!st?.isActive) return;
  const p = st.progress;
  if (p < 0.03 || p > 0.97) return;
  const idx = snapZoneIndex(p, bands);
  if (idx === null) return;                      // not in a readable zone — skip
  const target = bands[idx].snap01;
  if (Math.abs(target - p) < 0.018) return;     // already close enough
  snapping = true;
  lenis.scrollTo(st.start + target * (st.end - st.start), {
    duration: 0.85,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    onComplete: () => { snapping = false; },
  });
};
```

Debounce via Lenis `on('scroll', ...)`:
- Fine pointer (mouse): 90 ms debounce, `scrub: 0.55` on the ScrollTrigger
- Coarse pointer (touch): 55 ms debounce, `scrub: 0.22` on the ScrollTrigger

Detect coarse pointer with `window.matchMedia('(pointer: coarse)')`.

### 7. Container (scroll track) height

The outer `<section>` height determines how much physical scroll maps to 0→1 progress:

```ts
// coarsePointer uses shorter track (less scroll needed per section on touch)
const TRACK_SCALE      = 0.48; // fine pointer
const TRACK_SCALE_COARSE = 0.30; // coarse pointer
const MIN_VH           = 152; // fine pointer floor
const MIN_VH_COARSE    = 118; // coarse pointer floor

const sectionVh = Math.max(
  coarsePointer ? MIN_VH_COARSE : MIN_VH,
  Math.round(Math.max(2, sections.length) * 100 * (coarsePointer ? TRACK_SCALE_COARSE : TRACK_SCALE)),
);
```

### 8. `useHydrationReady`

Import from `@/hooks/useHydrationReady`. Pass `loaded` as the argument:

```ts
const ready = useHydrationReady(loaded);
```

This delays GSAP setup until: fonts loaded (or 1s timeout) → 3 rAFs → 50ms. The `useGSAP` guard is `if (!ready || !loaded) return`.

### 9. `pinnedscroll:progress` and `pinnedscroll:leave` events

These drive `ScrollProgressBar`. Fire them exactly as shown — the `detail` shape must match:

```ts
const emitProgress = (st: ScrollTrigger, progress01: number, active: boolean) => {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const n = sections.length;
  window.dispatchEvent(new CustomEvent('pinnedscroll:progress', {
    detail: {
      id,                                               // useId()
      currentIndex: n > 0 ? sectionAt(progress01, n) : 0,
      totalItems: Math.max(1, n),
      sectionStart: maxScroll > 0 ? st.start / maxScroll : 0,
      sectionEnd:   maxScroll > 0 ? st.end   / maxScroll : 1,
      isActive: active,
    },
  }));
};
const emitLeave = () =>
  window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id } }));
```

`sectionAt` converts 0–1 progress to a section index:
```ts
function sectionAt(p: number, n: number) {
  return Math.min(n - 1, Math.max(0, Math.floor((p * 100) / (100 / n))));
}
```

Fire `emitProgress` on: `onEnter`, `onEnterBack`, `onLeave`, `onLeaveBack`, `onUpdate`.
Fire `emitLeave` on: `onLeave`, `onLeaveBack`.

### 10. Progress bar segments (bottom of viewport)

A row of `n` thin segments at `bottom: 0`. They start at ~26% opacity pink and fill to full pink as sections are reached. At end of the GSAP timeline they animate upward as a staggered wave.

```tsx
// JSX (inside innerRef div)
{loaded && ready && hasText && (
  <div className="absolute bottom-0 left-0 right-0 z-[25] pointer-events-none flex h-3 gap-2 md:gap-3" aria-hidden>
    {sections.map((_, i) => (
      <div key={i} className={`min-w-0 flex-1 seq-progress-seg`}
        style={{ backgroundColor: i < progressBarFilled
          ? 'var(--color-pink)'
          : 'color-mix(in srgb, var(--color-pink) 26%, transparent)' }} />
    ))}
  </div>
)}
```

Drive `progressBarFilled` state from `onUpdate`:
```ts
setProgressBarFilled(Math.min(n, sectionAt(self.progress, n) + 1));
```

**Wave animation** — added to the same GSAP timeline after all text bands, starting after the last band's fade-out ends:

```ts
const segs = inner.querySelectorAll('.seq-progress-seg');
if (segs.length === n && n > 0) {
  const waveStart = bands[n-1].fadeOutStart + bands[n-1].fadeOutDur;
  const eachDur = 1.55;
  const staggerEach = eachDur * 0.1;
  const waveEnd = waveStart + staggerEach * Math.max(0, n-1) + eachDur;
  timelineEnd = Math.max(100, waveEnd + 0.05); // extend timeline if needed
  gsap.set(segs, { y: 0, opacity: 1 });
  tl.fromTo(segs,
    { y: 0, opacity: 1 },
    { y: '-92vh', opacity: 0, stagger: { each: staggerEach, from: 'start' }, duration: eachDur, ease: 'none' },
    waveStart,
  );
}
tl.to({}, { duration: 0.001 }, timelineEnd);
```

Cleanup: `gsap.killTweensOf(inner.querySelectorAll('.seq-progress-seg'))`.

### 11. Loading overlay (portal)

While video is loading, render a full-screen overlay over the entire page (portalled to `document.body`):

```tsx
{typeof document !== 'undefined' && videoUrl && !loaded &&
  createPortal(
    <div role="status" aria-busy="true" aria-live="polite"
      className="fixed inset-0 z-[500]" style={{ backgroundColor: bgColor }}>
      <span className="sr-only">{getSequenceStrings(locale).loading}</span>
    </div>,
    document.body,
  )}
```

No spinner needed — the overlay is full-screen solid color. The `sr-only` text handles accessibility.

### 12. Scroll indicator

Show a bounce arrow (swipe on mobile, scroll on desktop) during the first text band, hide after:

```tsx
{showIndicator && loaded && hasText && indicatorVisible && (
  <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
    ...Icon + label...
  </div>
)}
```

`indicatorVisible` starts `true`. Hide it when `onUpdate` progress passes the end of band 0's fade-out:
```ts
const show = self.progress * 100 < firstFadeOutEnd + 0.5;
if (show !== indicatorShownRef.current) {
  indicatorShownRef.current = show;
  setIndicatorVisible(show);
}
```
where `firstFadeOutEnd = bands[0].fadeOutStart + bands[0].fadeOutDur`.

---

## What to remove (debug code)

Delete all of the following — none of it is functionality:

1. `let _dbgScrubLogAt = 0;` and `let _dbgScrubEarlyN = 0;` module-level vars
2. Every `// #region agent log` … `// #endregion` block (multiple: inside `scrubVideoCurrentTime`, inside the seek lifecycle effect, inside `dbgScrollTriggerUpdate`, inside the post-load alignment effect)
3. The entire `dbgScrollTriggerUpdate` closure inside `useGSAP` and all calls to it (`dbgScrollTriggerUpdate(self)`)
4. The `useEffect` that listens to `video.addEventListener('seeking', ...)` and `video.addEventListener('seeked', ...)` — this was only for debug logging

---

## Hooks and utilities the component uses

### `useScrollLock(lock: boolean)` — `@/hooks/useScrollLock`
When `lock = true`: sets `document.body.style.overflow = 'hidden'`, `touchAction = 'none'`, adds `wheel`/`touchmove` preventDefault listeners. Reversed on cleanup.

### `useHydrationReady(enabled: boolean): boolean` — `@/hooks/useHydrationReady`
Returns `false` until: `document.fonts.ready` (or 1s) → 3 rAFs → 50ms timeout. Resets on route change. Gates all GSAP setup.

### `getSequenceStrings(locale: 'en' | 'es'): { swipe, scroll, loading }` — `@/utils/sequenceLocalization`
Returns `{ swipe: 'Swipe', scroll: 'Scroll', loading: 'Loading' }` in English; Spanish equivalents for `'es'`.

### `RichText` — `@/components/RichText`
Key config fields used here:
```ts
{
  textColor: string,
  textAlign: 'left' | 'center' | 'right',
  animated: false,          // always false in this slice
  headingFont: 'font-bamba-bold' | 'font-averia-serif-libre',
  bodyFont: 'font-bamba-bold' | 'font-averia-serif-libre',
  sizeMode: 'display',      // always display in this slice
  maxWidth?: string,        // optional
}
```

### Lenis global (`window.lenis`)
Type cast pattern used throughout:
```ts
type Lenis = {
  stop: () => void;
  start: () => void;
  scrollTo: (y: number, opts?: { immediate?: boolean; duration?: number; easing?: (t: number) => number; onComplete?: () => void }) => void;
  on: (event: 'scroll', fn: () => void) => () => void;
};
const lenis = (window as { lenis?: Lenis }).lenis;
```

---

## JSX structure

```
<section ref={containerRef} data-slice-type data-slice-variation data-nav-title data-nav-icon
  style={{ minHeight: `${sectionVh}vh`, backgroundColor: bgColor, isolation: 'isolate' }}>

  <div ref={innerRef} style={{ height: '100dvh', backgroundColor: bgColor }}>
    {/* Background image (z-0) */}
    {/* Video element (z-10) */}
    {/* Text overlays (z-20) */}
    {/* Progress segments (z-25, bottom-0) */}
    {/* Scroll indicator (z-30, bottom-16) */}
  </div>

  {/* Loading overlay portal (fixed, z-[500]) */}
</section>
```

Text overlay items use class `seq-text` (used by GSAP querySelector).
Progress segments use class `seq-progress-seg` (used by GSAP querySelector + cleanup).
Inner div does NOT need `overflow-hidden` — video is absolutely positioned within it.

---

## TypeScript notes

- `Content.SequenceSlice` from `@prismicio/client` is the correct type for the slice.
- `video_url` and `reverse` are not in the generated type yet (schema not yet pushed to Prismic). Cast them: `(slice.primary as Record<string, unknown>).video_url as string | undefined`
- `bgImage.url` from Prismic is typed `string | null | undefined` but is guarded by `bgImage.url &&`, so use `src={bgImage.url!}` for next/image.

---

## Verification checklist

- [ ] All `#region agent log` / `#endregion` blocks removed (grep for `7884` — must return zero results)
- [ ] Video scrubs smoothly on desktop Chrome, Safari, Firefox
- [ ] Video scrubs on iOS Safari (`play().catch(); pause()` touch unlock present)
- [ ] `reverse: true` plays video backward as scroll advances
- [ ] Text sections fade in/hold/fade out at correct positions
- [ ] Snap fires only when within a band's readable zone (not between captions)
- [ ] `pinnedscroll:progress` fires on every scroll frame while active (check ScrollProgressBar fills)
- [ ] Progress bar segments fill with scroll, wave-animate at the end
- [ ] Loading overlay covers page until video `loadeddata`/`canplaythrough` fires
- [ ] `npm run build` passes with zero TypeScript errors
