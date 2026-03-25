# CONTEXT-NAT-51 — Refactor LandingDrawer story cards into two sections

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-51 only. Do not touch anything outside this scope.

---

## Goal

Refactor `components/map/LandingPanelArticles.tsx` to split the single stories section into **two separate horizontal-scroll sections** based on `content_category` from the Prismic `article_post` document.

---

## New structure

| Section | Filter | Header label |
|---|---|---|
| Section 1 — Articles | `content_category === 'article'` (or absent/null) | "Articles" (localised) |
| Section 2 — Gallery / Videos | `content_category === 'gallery'` | "Gallery" (localised) |

Both sections render one below the other inside the LandingPanel drawer.

---

## Category field

**Type:** `article.data.content_category` — typed as `SelectField<"article" | "gallery", "filled">` in `prismicio-types.d.ts`

Articles without a category should default to **Section 1 (Articles)**.

---

## Card sizing

- Target: **3.5 cards visible across the full panel width**
- Formula: `calc((100vw - 40px) / 3.5)` (already implemented — keep this)
- **Desktop**: reduce card height — current image area uses `paddingBottom: '75%'` (4:3). Change to something more compact: `paddingBottom: '56.25%'` (16:9) or `paddingBottom: '66.67%'` (3:2) for desktop only
- **Mobile**: sizing is fine as-is — do not change mobile card dimensions

---

## Scroll behaviour

- Manual horizontal scroll only — no pagination indicators, dots, or arrows
- `scrollbarWidth: 'none'` — already applied, keep it
- Scroll visibility is obvious because cards peek at the right edge

---

## Component structure

- Both sections are variants of the same card component — **DRY**, reuse as much as possible
- These are **not slices** — they live inside `LandingPanelArticles.tsx` only
- Each section has its own title/header label above the scroll row

---

## i18n for section headers

Follow the existing pattern in the codebase (see `slices/FooterMap/index.tsx`):

```typescript
const content = {
  en: { articlesLabel: "Articles", galleryLabel: "Gallery" },
  es: { articlesLabel: "Artículos", galleryLabel: "Galería" },
};
const { locale } = useLocale();
const t = content[locale] ?? content.en;
```

---

## What NOT to touch

- `Map3DClient.tsx` — do not modify
- `animations/SmoothScrolling.tsx`
- Any slice component
- `slices/HorizontalScroll/` — separate component, unrelated
- Prismic schemas (`customtypes/`)

---

## Verification

- [ ] Articles section shows only articles (`content_category === 'article'` or absent)
- [ ] Gallery section shows only gallery items (`content_category === 'gallery'`)
- [ ] Both sections have a visible header label
- [ ] `/es/` — labels are in Spanish
- [ ] Cards show 3.5 across on mobile horizontal scroll
- [ ] Desktop card aspect ratio is more compact than current 4:3
- [ ] No horizontal overflow or scroll breakage
- [ ] `npm run build` passes with no TypeScript errors
