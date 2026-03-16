# NAT-7 MapOverview — SSR Debug Report

**Date:** 2026-03-16
**Status:** Analysis complete — implementation recommendations below

---

## What Broke SSR

Re-enabling the GSAP imports (the diff below) triggered a hydration failure:

```diff
+import { useGSAP } from "@gsap/react";
+import { gsap } from "gsap";
+import { ScrollTrigger } from "gsap/ScrollTrigger";
+import { SplitText } from "gsap/SplitText";
+import useHydrationReady from "@/hooks/useHydrationReady";
```

### What the error is NOT

Module-level GSAP imports are **not** inherently SSR-unsafe in this codebase. Every other animated slice uses the same pattern:

| Slice | GSAP import level | typeof window guard | Works |
|-------|------------------|---------------------|-------|
| `BlockSequence` | module-level | ✅ before `registerPlugin` | ✅ |
| `Sequence` | module-level | ✅ before `registerPlugin` | ✅ |
| `AnimatedText` | module-level | ❌ (relies on `@gsap/react`) | ✅ |
| `SmoothScrolling` | module-level | ✅ before `registerPlugin` | ✅ |
| `MapOverview` (broken) | module-level | ✅ before `registerPlugin` | ❌ |

GSAP 3 is SSR-safe at import time — plugins don't execute browser code until they're used inside effects.

### Most Likely Root Causes

#### 1. Missing `split.revert()` + missing `revertOnUpdate: true` in `useGSAP`

This is the primary root cause, confirmed by reading `@gsap/react` source code directly.

From `node_modules/@gsap/react/src/index.js` lines 35–45:
```javascript
deferCleanup = dependencies && dependencies.length && !revertOnUpdate;
// First useLayoutEffect (empty deps) — unmount cleanup only
// Second useLayoutEffect (actual deps):
//   if deferCleanup → only runs on unmount (NOT on dependency changes)
//   if !deferCleanup (revertOnUpdate: true) → runs BEFORE effect re-runs
```

The current MapOverview `useGSAP` is:
```tsx
// ❌ Current — no cleanup AND no revertOnUpdate
useGSAP(() => {
  if (!ready || ...) return;
  const headingSplit = new SplitText(headingRef.current, { type: "lines", mask: "lines" });
  gsap.set(headingSplit.lines, { y: "100%" });
  gsap.timeline({ scrollTrigger: { ... } }).to(headingSplit.lines, { y: "0%", ... });
  // ← no return () => { headingSplit.revert(); }
}, { scope: containerRef, dependencies: [ready] });
// ← no revertOnUpdate: true
```

**What actually happens on route change:**
1. `useHydrationReady` resets `ready` to `false` (pathname changed)
2. `useGSAP` re-runs because `ready` is a dependency
3. Because `revertOnUpdate` is absent, `deferCleanup = true` — **the previous cleanup is NOT called**
4. `ready === false` so the early return fires — appears safe
5. `useHydrationReady` sets `ready` back to `true`
6. `useGSAP` re-runs AGAIN
7. `new SplitText(...)` runs on a DOM already split from the previous visit — wrapping already-wrapped nodes
8. DOM diverges from React virtual DOM → `removeChild` on next reconciliation

Without `revertOnUpdate: true`, the cleanup that calls `split.revert()` is only invoked at unmount, never between dependency changes.

#### 2. SplitText applied to the `<RichText>` wrapper div

```tsx
<div ref={headingRef} className="text-heading mb-8">
  <RichText field={slice.primary.heading} ... />
</div>
```

`headingRef` points to the outer `<div>` that wraps a `<RichText>` component. SplitText traverses into `RichText`'s rendered DOM. When React later re-renders `RichText` (e.g. prop change, locale switch), it tries to reconcile against nodes GSAP has split and wrapped — causing `removeChild`/`insertBefore` failures.

`AnimatedText` avoids this by applying SplitText only to a leaf `<p>` or `<h*>` element that React does not further touch.

#### 3. `mask: "lines"` creates DOM structure GSAP owns but React doesn't expect

`mask: "lines"` in GSAP 3.12+ wraps each line in an `overflow:hidden` div internally. While cleaner than manual wrapping, it still creates DOM nodes that are outside React's virtual DOM tree. Without `revert()`, these orphaned wrappers accumulate across re-renders, ultimately triggering React's error boundary on hydration.

---

## Lessons Learned

1. **GSAP SplitText must always be reverted.** Every `new SplitText(...)` must have a matching `split.revert()` in the `useGSAP` or `gsap.context()` cleanup function. Failure to do so causes DOM drift across re-renders.

2. **Do not point SplitText at a React-managed component boundary.** Only apply SplitText to leaf elements (`<h1>`, `<p>`, `<span>`) that React renders as static text. Pointing it at a component wrapper (like `<RichText>`) puts two reconcilers — React and GSAP — in conflict over the same DOM subtree.

3. **`useHydrationReady` re-fires on every route change.** The hook resets to `false` on `pathname` change. Any `useGSAP` or `useEffect` that depends on `[ready]` will re-run on every navigation. Animations must clean up properly on each cycle.

4. **`useGSAP` without `revertOnUpdate: true` defers cleanup until unmount.** When `dependencies` are provided but `revertOnUpdate` is omitted, the `@gsap/react` hook sets `deferCleanup = true` and the returned cleanup function is only called when the component unmounts — never between dependency changes. Any split that needs reverting on each re-run requires `revertOnUpdate: true`. See `node_modules/@gsap/react/src/index.js:35`.

5. **`useGSAP` scope handles animation cleanup, but NOT SplitText DOM cleanup.** The `scope` option reverts tweens and contexts when the effect re-runs, but `split.revert()` must be called explicitly in your returned cleanup function.

5. **`gsap.context()` inside `useEffect` (BlockSequence pattern) is more defensive** than bare `useGSAP` because `ctx.revert()` kills all GSAP animations AND reverts SplitText instances that were created inside the context — provided you push them into the context.

---

## What to Avoid

- `useGSAP` with `dependencies` but without `revertOnUpdate: true` when SplitText is involved — cleanup is deferred to unmount only
- `new SplitText(ref.current, ...)` inside `useGSAP` without a `return () => split.revert()` cleanup
- Pointing SplitText at a `<div ref={…}>` that wraps a React component (`<RichText>`, `<Image>`, etc.)
- Re-using `headingRef`/`bodyRef` directly as SplitText targets when those refs point to container divs
- `mask: "lines"` without cleanup — it's still DOM mutation that needs reverting
- Calling `ScrollTrigger.refresh()` in the same tick as SplitText creation (race condition with Lenis)

---

## Safe Implementation: Alternatives

### Option A — `useGSAP` with explicit cleanup (minimal change)

Use `useGSAP` exactly as other slices do, but:
1. Target `querySelectorAll` inside the ref to find leaf text nodes
2. Store split instances and revert them in the cleanup return

```tsx
useGSAP(() => {
  if (!ready || !containerRef.current) return;

  const splits: ReturnType<typeof SplitText.prototype.constructor>[] = [];

  // Target leaf elements, not the RichText wrapper div
  const headingEls = headingRef.current?.querySelectorAll<HTMLElement>("h1,h2,h3");
  headingEls?.forEach((el) => {
    const split = new SplitText(el, { type: "lines", mask: "lines" });
    gsap.set(split.lines, { y: "100%" });
    gsap.timeline({
      scrollTrigger: {
        trigger: el,
        start: "top 80%",
        end: "bottom 30%",
        scrub: 1,
      },
    }).to(split.lines, { y: "0%", stagger: 0.08, ease: "none" });
    splits.push(split);
  });

  const bodyEls = bodyRef.current?.querySelectorAll<HTMLElement>("p");
  bodyEls?.forEach((el) => {
    const split = new SplitText(el, { type: "lines", mask: "lines" });
    gsap.set(split.lines, { y: "100%" });
    gsap.timeline({
      scrollTrigger: {
        trigger: el,
        start: "top 75%",
        end: "bottom 20%",
        scrub: 1,
      },
    }).to(split.lines, { y: "0%", stagger: 0.08, ease: "none" });
    splits.push(split);
  });

  // ← CRITICAL: revert all splits on cleanup
  return () => {
    splits.forEach((s) => s.revert());
  };
  // ← CRITICAL: revertOnUpdate ensures cleanup runs BEFORE effect re-runs on dependency changes,
  //   not deferred until unmount. Without this, re-splits accumulate across navigations.
}, { scope: containerRef, dependencies: [ready], revertOnUpdate: true });
```

### Option B — `gsap.context()` inside `useEffect` (BlockSequence pattern)

More defensive; `ctx.revert()` handles all cleanup automatically:

```tsx
const gsapCtx = useRef<gsap.Context | null>(null);

useEffect(() => {
  if (!ready || !containerRef.current) return;

  gsapCtx.current = gsap.context(() => {
    const headingEls = headingRef.current?.querySelectorAll<HTMLElement>("h1,h2,h3");
    headingEls?.forEach((el) => {
      const split = new SplitText(el, { type: "lines", mask: "lines" });
      gsap.set(split.lines, { y: "100%" });
      gsap.timeline({
        scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 30%", scrub: 1 },
      }).to(split.lines, { y: "0%", stagger: 0.08, ease: "none" });
      // Register split for automatic revert when context reverts
      gsapCtx.current?.add(() => () => split.revert());
    });
    // ...similar for body
  }, containerRef);

  return () => {
    gsapCtx.current?.revert();
    gsapCtx.current = null;
  };
}, [ready]);
```

### Option C — Use existing `createSplitTextWithMask` utility (Sequence pattern)

Avoids `mask: "lines"` entirely; uses the project's battle-tested manual wrapper approach:

```tsx
import { createSplitTextWithMask, cleanupSplitText } from "@/utils/splitTextUtils";

const splitsRef = useRef<SplitTextInstance[]>([]);

useGSAP(() => {
  if (!ready || !containerRef.current) return;

  const container = containerRef.current;
  splitsRef.current = [];

  const headingEls = headingRef.current?.querySelectorAll<HTMLElement>("h1,h2,h3") ?? [];
  headingEls.forEach((el) => {
    const split = createSplitTextWithMask(el);
    gsap.set(split.lines, { yPercent: 110 });
    gsap.timeline({
      scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 30%", scrub: 1 },
    }).to(split.lines, { yPercent: 0, stagger: 0.08, ease: "none" });
    splitsRef.current.push(split);
  });

  // ...similar for body elements

  return () => cleanupSplitText(container, splitsRef.current);
}, { scope: containerRef, dependencies: [ready] });
```

---

## Recommended Approach

**Use Option A** (minimal change from current code) with these four fixes:

1. Target `querySelectorAll("h1,h2,h3")` and `querySelectorAll("p")` on the refs instead of the ref elements directly
2. Collect all `SplitText` instances into an array
3. Return `() => splits.forEach(s => s.revert())` from the `useGSAP` callback
4. Add `revertOnUpdate: true` to the `useGSAP` options object

This matches the pattern `AnimatedText.tsx` uses (GSAP `mask: "lines"` + `split.revert()` in cleanup) and avoids the React-managed boundary problem.

The `typeof window` guard around `registerPlugin` and the `useHydrationReady` hook are both correct and should remain unchanged.

---

## Cross-References

- `animations/AnimatedText.tsx` — `mask: "lines"` pattern with proper `split.revert()` cleanup
- `slices/BlockSequence/index.tsx` — `gsap.context()` pattern; most defensive cleanup
- `slices/Sequence/index.tsx` — `useGSAP` + `createSplitTextWithMask` + route-change reset
- `utils/splitTextUtils.ts` — `createSplitTextWithMask` and `cleanupSplitText` utilities
- `hooks/useHydrationReady.ts` — resets on every `pathname` change; effects must handle re-run
