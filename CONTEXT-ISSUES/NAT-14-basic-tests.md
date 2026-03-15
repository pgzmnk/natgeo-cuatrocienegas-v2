# CONTEXT-NAT-14 — Basic lightweight smoke tests

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-14 only. Do not touch anything outside this scope.

---

## What to build

Two lightweight smoke test suites using Playwright to verify core functionality:

1. **Landing page (`/`) — sections render and scroll correctly**
   - Verify all slices in the home_page are rendered to the DOM
   - Verify scroll interactions trigger (ScrollTrigger, Lenis, GSAP animations)
   - Verify page does not crash during scroll
   - Test on desktop (1920x1080) and mobile (375x667)

2. **Map page (`/map`) — Mapbox and Three.js initialize**
   - Verify Mapbox canvas renders
   - Verify Three.js tileset layer loads
   - Verify article markers layer loads and renders
   - Verify page does not crash during load and interaction
   - Test on desktop and mobile

---

## Scope & constraints

- **Smoke tests only** — verify things render and don't crash, not deep behavior verification
- **Playwright** (headless, local development)
- **Desktop + mobile** viewports
- **No CI yet** — run locally only for now
- **No API mocking** — tests hit real Prismic + Webflow APIs
- **i18n** — test English locale only (`/en` routes)

---

## Files to create

```
tests/
├── e2e/
│   ├── landing-page.spec.ts
│   ├── map-page.spec.ts
│   └── fixtures/
│       └── page.ts
├── playwright.config.ts
└── .env.test
```

Package dependencies:
- `@playwright/test` (already in devDeps, verify version)
- `@types/node` (already present)

---

## Test cases

### Landing page tests (`landing-page.spec.ts`)

```
✓ Desktop: all sections render
✓ Desktop: scroll does not crash
✓ Desktop: ScrollTrigger animations fire (scroll position changes)
✓ Mobile: all sections render
✓ Mobile: scroll does not crash
```

**Implementation notes:**
- Use `page.locator()` to find slices by data-slice-name or class
- Use `page.evaluate()` to check `window.lenis` and `window.gsap` are defined
- Scroll using `page.evaluate()` with `window.lenis.scrollTo()` (not native scroll)
- Wait for any animation frames or transitions before asserting

### Map page tests (`map-page.spec.ts`)

```
✓ Desktop: Mapbox canvas renders
✓ Desktop: Three.js scene layer initializes
✓ Desktop: Article markers render (count > 0)
✓ Desktop: map does not crash during pan/zoom
✓ Mobile: Mapbox canvas renders
✓ Mobile: Article markers render
```

**Implementation notes:**
- Wait for `canvas` element in the DOM (Mapbox)
- Check for Three.js scene via `page.evaluate()`: `window.THREE !== undefined && renderer !== null`
- Count `.mapboxgl-marker` elements (article markers)
- Simulate pan/zoom using Mapbox GL JS API via `page.evaluate()`

---

## Playwright config

- Base URL: `http://localhost:3000`
- Headless mode: true
- Retries: 1 (smoke tests only, no flakiness tolerance)
- Timeout per test: 30s
- Viewports: 1920x1080 (desktop), 375x667 (mobile)

---

## Running tests

```bash
npm run dev         # start local server
npm run test:e2e    # run Playwright tests (in separate terminal)
```

Test output should show:
```
landing-page.spec.ts (2 configs)
  ✓ Desktop: all sections render
  ✓ Desktop: scroll does not crash
  ✓ ...
```

---

## Future (not in scope)

- CI/GitHub Actions integration
- API mocking / fixtures
- Performance benchmarks
- Mobile gesture testing (swipe, pinch)
- Webflow API error handling
- Deep animation timing verification
