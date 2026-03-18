# CONTEXT-NAT-32 — Share anchor query params for timeline cards

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-32 only. Do not touch anything outside this scope.

---

## What we built

Two levels of deep-linking via URL query parameters:

1. **Slice-level**: `?slice=horizontal_scroll` → scrolls to the HorizontalScroll slice on page load
2. **Card-level**: `?slice=horizontal_scroll&card=2` → scrolls to the slice AND navigates to that specific timeline card

---

## Files changed

### 1. `components/ScrollToSlice.tsx` (new)
- Client component, reads `?slice=` from URL search params
- Finds matching `[data-slice-type]` element, scrolls to it
- Retries after 600ms for dynamically loaded content
- Follows same pattern as existing `ScrollToHash.tsx`

### 2. `slices/HorizontalScroll/index.tsx`
- **Share button**: builds URL with `?slice=horizontal_scroll&card={index}` instead of bare `window.location.href`
- **On mount**: reads `?slice=horizontal_scroll&card=N` from search params, jumps to card N after GSAP layout settles (700ms delay)
- Uses `useSearchParams()` from Next.js

### 3. `app/[lang]/[[...slug]]/page.tsx`
- Imports and renders `<ScrollToSlice />` in the home page branch, alongside existing `<SectionNav />`

---

## How it works

### Sharing flow:
1. User clicks share button on timeline card at index `i`
2. SharePopup receives URL like `https://cienegas.org/en?slice=horizontal_scroll&card=2`
3. User shares via social media or copies link

### Deep-link flow:
1. Someone opens `https://cienegas.org/en?slice=horizontal_scroll&card=2`
2. `ScrollToSlice` scrolls to the `[data-slice-type="horizontal_scroll"]` element
3. HorizontalScroll's mount effect reads `card=2`, calls `goTo(2)` to show that card

---

## Extensibility

Any slice can participate in slice-level deep-linking by just having `data-slice-type` (all slices already do). For card-level deep-linking within a slice, each slice reads its own sub-params.

---

## What NOT to touch

- GSAP animation logic in HorizontalScroll
- `usePinnedScroll` hook internals
- Other slices
- Prismic schemas
