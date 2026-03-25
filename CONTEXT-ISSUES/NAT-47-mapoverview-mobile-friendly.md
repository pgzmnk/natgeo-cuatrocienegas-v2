# CONTEXT-NAT-47 — Update MapOverview slice to be mobile friendly

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-47 only. Do not touch anything outside this scope.

---

## Goal

Make the `MapOverview` slice (`slices/MapOverview/index.tsx`) responsive and usable on mobile viewports. The slice currently targets desktop layout; mobile needs dedicated treatment.

---

## Scope of investigation

Before implementing, read `slices/MapOverview/index.tsx` in full to understand the current layout. Key areas to audit:

- Fixed pixel widths or heights that don't scale on small screens
- Text sizes that are too large or too small on mobile
- Buttons/controls that are hard to tap (below 44px touch target)
- Overflow or clipping on narrow viewports
- The article list / card grid — how many columns, how they wrap
- Any hardcoded desktop-only positioning (e.g. `absolute`, `fixed` with large offsets)

---

## General mobile-friendly principles to apply

- Replace fixed `px` widths with `%`, `vw`, or `max-w-*` Tailwind classes
- Use responsive Tailwind prefixes (`sm:`, `md:`) rather than duplicating components
- Ensure tap targets are ≥ 44px (`min-h-[44px]`, `min-w-[44px]`)
- Use responsive font sizes (`text-sm md:text-base lg:text-lg`) rather than fixed sizes
- Cards/article lists: single column on mobile, grid on desktop
- Avoid horizontal overflow — test at 375px viewport width

---

## What NOT to touch

- The `handleExplore()` and `handleHistory()` navigation logic
- GSAP animations or ScrollTrigger pins
- `animations/SmoothScrolling.tsx`
- Any other slice components
- `components/map/Map3DClient.tsx`
- Prismic schema fields

---

## Verification

- [ ] MapOverview slice renders without horizontal overflow at 375px (iPhone SE)
- [ ] All text is readable (no overflow, no truncation unless intentional)
- [ ] Buttons have adequate tap target size (≥ 44px)
- [ ] Article cards/list adapts to single column on mobile
- [ ] Desktop layout is unchanged (test at 1280px)
- [ ] `npm run build` passes with no TypeScript errors
