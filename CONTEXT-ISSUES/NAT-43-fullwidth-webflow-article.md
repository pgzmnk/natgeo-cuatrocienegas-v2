# CONTEXT-NAT-43 — Full-width article layout for Webflow `fullwidth` flag

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-43 only. Do not touch anything outside this scope.

---

## Goal

When a Webflow CMS article (`natgeo_articles` collection) has `fullwidth: true`, render the article body without the standard `max-w-[900px]` container constraint — full width, with organic breathing room padding.

When `fullwidth` is false or absent: leave everything exactly as-is.

---

## Changes required

### 1. `lib/webflow.ts` — add `fullwidth` to interface

Add `fullwidth?: boolean` to the `WebflowArticle` interface's `fieldData`:

```typescript
interface WebflowArticle {
  fieldData: {
    // existing fields...
    fullwidth?: boolean;
  };
}
```

### 2. `components/WebflowRichText/index.tsx` — derive and apply modifier class

This is a server component that already fetches the article. Derive `fullwidth` from the fetched article data and pass it as a CSS modifier class:

```tsx
const fullwidth = article?.fieldData?.fullwidth ?? false;
// ...
<div className={`webflow-richtext${fullwidth ? ' webflow-richtext--fullwidth' : ''}`}>
```

### 3. `app/globals.css` — add modifier class styles

```css
/* Full-width article layout */
.webflow-richtext--fullwidth {
  max-width: none;
  padding-left: clamp(1rem, 4vw, 3rem);
  padding-right: clamp(1rem, 4vw, 3rem);
}

/* Full-width YouTube video embeds */
.webflow-richtext--fullwidth .w-richtext-figure-type-video {
  width: 100%;
}

.webflow-richtext--fullwidth .w-richtext-figure-type-video > div {
  position: relative;
  width: 100%;
  padding-bottom: 56.25%; /* 16:9 */
  height: 0;
}

.webflow-richtext--fullwidth .w-richtext-figure-type-video iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
```

---

## Layout rules

| Mode | max-width | Horizontal padding |
|---|---|---|
| Default (`fullwidth: false`) | `max-w-[900px]` (unchanged) | unchanged |
| Full-width (`fullwidth: true`) | none | `clamp(1rem, 4vw, 3rem)` |

- Mobile: full-width articles remain full-width — no override needed, `clamp` handles small screens
- Do NOT change `page.tsx` — handle layout entirely via the CSS modifier class

---

## What NOT to touch

- `components/RichText/index.tsx` — this is the Prismic rich text renderer, not the Webflow one
- `Map3DClient.tsx`
- `animations/SmoothScrolling.tsx`
- Prismic custom types (`customtypes/`)
- Any slice components

---

## Verification

- [ ] Article with `fullwidth: true` in Webflow CMS renders without `max-w-[900px]` constraint
- [ ] Article with `fullwidth: false` (or absent) renders exactly as before
- [ ] YouTube videos in a full-width article span the full component width with 16:9 aspect ratio
- [ ] No horizontal overflow on mobile
- [ ] `npm run build` passes with no TypeScript errors
