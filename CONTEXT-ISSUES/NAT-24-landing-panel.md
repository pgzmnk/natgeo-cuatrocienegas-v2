# CONTEXT-NAT-24 — Map: Google Maps-style landing panel

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-24 only.

**Linear:** https://linear.app/natgeo/issue/NAT-24
**Branch:** `claude/nat-24-map-refactor-7kIgd`
**Depends on:** NAT-8 (ArticleDrawer shell — Done)
**Parallel:** NAT-23 (mobile drawer polish — coordinate on ArticleDrawer.tsx)

---

## What this builds

Replaces the existing `ArticleSidebar` overlay with a **Google Maps-style landing panel** that greets users when they first arrive at `/map`. The landing panel contains:

- Location identity (title, tagline)
- Live weather widget for Cuatro Ciénegas
- Rotating ecosystem facts
- Articles list (replaces the sidebar article list)
- Share button

The landing panel coexists with the existing `ArticleDrawer`. When a user opens an article, the landing panel hides. When the article is closed, the landing panel returns.

---

## State machine

Two pieces of shared state live in `Map3DClient`:

| State | Type | Values |
|---|---|---|
| `drawerMode` | derived | `'landing'` when `articleSlug === null`, `'article'` when `articleSlug !== null` |
| `landingPanelOpen` | `boolean` | `true` by default |

Landing panel visible: `drawerMode === 'landing' && landingPanelOpen === true`
Article drawer visible: `drawerMode === 'article'` (driven by `articleSlug`)

### Expand tab visibility

A floating expand tab re-opens the landing panel when it is closed:

- **Show**: `drawerMode === 'landing' && landingPanelOpen === false`
- **Show**: `drawerMode === 'article' && drawerSize !== 'full'` (handled internally by ArticleDrawer's DrawerTabButton)
- **Hide**: `drawerMode === 'article' && drawerSize === 'full'` (handled internally)

---

## Deep link behaviour

| URL | Behaviour |
|---|---|
| `/map` | Landing panel opens in `open` state by default |
| `/map?article=valid-slug` | Article drawer opens directly; landing panel never shows |
| `/map?article=nonexistent-slug` | Article drawer opens showing a friendly 404. Landing panel never shows. **Do NOT silently fall back to landing panel.** |

### 404 message spec

> "We couldn't find that article. Close this panel and tap a marker on the map to explore."

Include a close button. Keep the drawer open (do not auto-dismiss).

---

## Empty articles list

If Prismic returns no enabled articles, hide the Articles section in the landing panel entirely — no empty carousel shell.

---

## Share button

```ts
const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
        await navigator.share({ url });
    } else {
        await navigator.clipboard.writeText(url);
        setShowCopied(true);
        setTimeout(() => setShowCopied(false), 2000);
    }
};
```

Guard with `if (navigator.share)`. Show "Link copied!" confirmation for clipboard fallback.

---

## Files changed

| File | Change |
|---|---|
| `components/map/ArticleSidebar.tsx` | **DELETE** — replaced by LandingPanel |
| `components/map/LandingPanel.tsx` | **NEW** — main landing panel shell |
| `components/map/LandingPanelWeather.tsx` | **NEW** — weather widget (Open-Meteo API) |
| `components/map/LandingPanelFacts.tsx` | **NEW** — rotating ecosystem facts |
| `components/map/LandingPanelArticles.tsx` | **NEW** — articles list replacing sidebar |
| `components/map/ArticleDrawer.tsx` | **MODIFY** — add `maxState` prop |
| `components/map/ArticleDrawerContent.tsx` | **MODIFY** — 404 state: add close button + spec message |
| `components/map/Map3DClient.tsx` | **MODIFY** — state machine, render LandingPanel |
| `tests/e2e/landing-panel.spec.ts` | **NEW** — Playwright tests |

---

## LandingPanel visual spec

- **Desktop**: fixed left panel, `33vw` wide, same glassmorphism style as `ArticleDrawer`
- **Mobile**: bottom sheet, `40vh` tall, same glassmorphism style
- **No fullwidth state** — only open/closed
- **Positioning**: left side on desktop (complements ArticleDrawer on right), bottom on mobile
- **Close button**: CollapseButton style from ArticleDrawer (right edge on desktop, bottom edge on mobile)
- **Expand tab**: small floating pill that re-opens landing panel when closed

---

## Weather widget

API: `https://api.open-meteo.com/v1/forecast`
Coordinates: Cuatro Ciénegas — `latitude=26.9916, longitude=-102.0758`
Params: `current=temperature_2m,weather_code`
No API key required (Open-Meteo is free and open).

---

## Coordination with NAT-23

NAT-23 touches `ArticleDrawer.tsx` (mobile drawer polish). Coordinate to avoid conflicts:
- NAT-24 adds `maxState` prop — add it at the top of the props interface
- Do not restructure the existing `size` state or `DrawerTabButton`
