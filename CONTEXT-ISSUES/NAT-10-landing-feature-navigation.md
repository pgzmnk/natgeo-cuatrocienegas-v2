# CONTEXT-NAT-10 — Add feature navigation to landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-10 only. Do not touch anything outside this scope.

---

## What to build

A **dot/section navigation** overlay on the landing page that lets users jump between major scroll sections. It must work alongside Lenis smooth scroll and the existing `pinned:wheel` event system.

---

## Existing architecture to understand before coding

### Navbar (`components/layout/Navbar.tsx`)

- Uses Framer Motion `useScroll()` to track `scrollY`
- Hides when scrolling down past 100px, shows when scrolling up, always visible ≤ 50px
- **`pinned:wheel` event listener** (lines 59-67): when a pinned section is scrolling, this custom event fires instead of native scroll. Navbar sets visibility from `detail.up` (true = scrolling up = show).
- Renders: Home button (non-home pages), Map button (non-map pages), language toggle (home page only)
- Uses `motion.header` with Framer Motion `animate={{ y: ... }}` for show/hide

### Lenis scroll-to pattern

**`window.lenis` is exposed globally** in `animations/SmoothScrolling.tsx` (line 37). Use this pattern for programmatic scrolling:

```ts
interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number | string, options?: Record<string, unknown>) => void };
}

const win = window as WindowWithLenis;
win.lenis?.scrollTo(element, { duration: 1.2 });
// or by offset:
const top = el.getBoundingClientRect().top + window.scrollY;
win.lenis?.scrollTo(top, { duration: 1.2 });
```

Do NOT use `element.scrollIntoView()` or `window.scrollTo()` — these conflict with Lenis.

### Section ID system

Slices that support section anchors (all define `section_id` as a Prismic Text field):
- `MediaOverlay`, `ArticleHeaderBlock`, `ArticleGridBlock`, `TwoColumns`, `Iframe`
- All follow the pattern: `id={slice.primary.section_id || \`section-${index}\`}` on the outer `<section>` element

**Slices without `section_id`:**
- `Sequence` — no section ID (pinned scroll section)
- `BlockSequence` — no section ID
- `HorizontalScroll` — has `section_id` per timeline *item* only, not on the outer slice

**The `MapOverview` slice uses `data-slice-type="map_overview"`** — can be targeted by that attribute.

### Home page slice rendering (`app/[lang]/[[...slug]]/page.tsx`, lines 140-151)

```tsx
<main className="relative">
  <ScrollProgressBar color="#ffffff" ... height={150} width={2} />
  <SliceZone slices={page.data.slices} components={components} />
</main>
```

Slices render in Prismic CMS order. The home page has a `ScrollProgressBar` (vertical white line on left side) already.

### pinned:wheel events (`hooks/usePinnedScroll.ts`)

Fires on wheel/touch scroll inside pinned sections (`Sequence`, `HorizontalScroll`):
```ts
window.dispatchEvent(new CustomEvent('pinned:wheel', { detail: { up: boolean } }));
```

Any section nav component must listen to this event to update the active section indicator when the user scrolls within pinned sections.

---

## Design: dot navigation

A **vertical dot nav** fixed to the right side of the screen. Each dot represents a major landing page section. Clicking a dot smooth-scrolls to that section via Lenis.

```
   •   ← Sequence (hero)
   •   ← MapOverview
   •   ← HorizontalScroll (timeline)
  [•]  ← current section (active, larger/highlighted)
   •   ← BlockSequence / etc.
```

**Visual:**
- Fixed position: `right-4 top-1/2 -translate-y-1/2 z-50`
- Dots: 8px circles, white/semi-transparent inactive, solid white or pink active
- No labels (keep it minimal) — optionally show section label on hover
- Hidden on non-home pages (check `isHomePage`)

---

## Files to create / modify

### 1. `components/layout/SectionNav.tsx` — NEW

`"use client"` component. Key responsibilities:

**a) Section definitions** — hardcoded list of sections with `selector` and `label`:
```ts
const SECTIONS = [
  { id: 'sequence',         selector: '[data-slice-type="sequence"]',          label: 'Intro' },
  { id: 'map_overview',     selector: '[data-slice-type="map_overview"]',       label: 'Map' },
  { id: 'horizontal_scroll',selector: '[data-slice-type="horizontal_scroll"]',  label: 'Timeline' },
  // add more as needed based on the home_page Prismic content
];
```

**b) Active section tracking** — use `IntersectionObserver` to track which section is in the viewport:
```ts
useEffect(() => {
  const observers = SECTIONS.map(({ id, selector }) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setActiveId(id);
    }, { threshold: 0.3 });
    obs.observe(el);
    return obs;
  });
  return () => observers.forEach(obs => obs?.disconnect());
}, []);
```

**c) `pinned:wheel` listener** — update active section when scrolling within pinned slices:
```ts
useEffect(() => {
  const onPinnedWheel = (e: Event) => {
    // Pinned sections (Sequence, HorizontalScroll) are active when scrolling within them
    // The pinned:wheel event tells us direction but not position
    // Use IntersectionObserver as primary source — this is supplementary
  };
  window.addEventListener('pinned:wheel', onPinnedWheel);
  return () => window.removeEventListener('pinned:wheel', onPinnedWheel);
}, []);
```

**d) Click handler** — scroll to section via Lenis:
```ts
const scrollToSection = (selector: string) => {
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const win = window as WindowWithLenis;
  win.lenis?.scrollTo(top, { duration: 1.2 });
};
```

**e) Render:**
```tsx
return (
  <nav className="fixed right-4 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-3 hidden md:flex">
    {SECTIONS.map(({ id, selector, label }) => (
      <button
        key={id}
        onClick={() => scrollToSection(selector)}
        aria-label={label}
        className={`w-2 h-2 rounded-full transition-all duration-300
          ${activeId === id
            ? 'bg-white scale-150'
            : 'bg-white/40 hover:bg-white/70'
          }`}
      />
    ))}
  </nav>
);
```

Hide on mobile (`hidden md:flex`) — dots are too small to tap reliably on mobile.

### 2. `app/[lang]/[[...slug]]/page.tsx` — MODIFY (home page branch only)

Add `<SectionNav>` inside the home page `<main>` block:

```tsx
import SectionNav from '@/components/layout/SectionNav';

// In HOME branch:
return (
  <main className="relative">
    <ScrollProgressBar ... />
    <SectionNav />
    <SliceZone slices={page.data.slices} components={components} />
  </main>
);
```

---

## What NOT to touch

- `components/layout/Navbar.tsx` — do not modify
- `animations/SmoothScrolling.tsx` — do not modify
- `hooks/usePinnedScroll.ts` — do not modify
- Any slice components — do not add `data-testid` or modify render logic
- The `pinned:wheel` event system — listen to it, do not change it

---

## Constraints

- **Only renders on home page** — `SectionNav` checks `usePathname()` or is conditionally rendered from the home page branch in `page.tsx`
- **Desktop only** (`hidden md:flex`) — mobile is touch-driven, dots are too small
- **Lenis scrollTo only** — never native `scrollIntoView` or `window.scrollTo`
- **No GSAP** — Framer Motion or plain CSS transitions for dot animation (keep it lightweight)
- **No new Prismic fields** — section list is hardcoded in the component; sections won't change often

---

## Done looks like

- [ ] Dot nav appears on the landing page, fixed right side, vertically centered
- [ ] One dot per major landing section (Sequence, MapOverview, HorizontalScroll, etc.)
- [ ] Clicking a dot smooth-scrolls to that section via `window.lenis.scrollTo()`
- [ ] Active dot is visually distinct (larger, brighter)
- [ ] Active dot updates correctly when scrolling through sections
- [ ] Dot nav hidden on mobile (≤ md breakpoint)
- [ ] Dot nav hidden on article pages, map page, and all non-home pages
- [ ] `pinned:wheel` events do not cause conflicts (scroll still works within pinned sections)
- [ ] Navbar `pinned:wheel` behavior still works correctly (no regression)
- [ ] No TypeScript errors
- [ ] No console errors
