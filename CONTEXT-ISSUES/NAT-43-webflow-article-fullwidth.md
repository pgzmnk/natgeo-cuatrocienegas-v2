# CONTEXT-NAT-43 — Full-width layout for Webflow articles when `fullwidth` param is true

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-43 only. Do not touch anything outside this scope.

---

## What to build

When a Webflow CMS article has its `fullwidth` boolean field set to `true`, render the article body without the standard `max-w-[900px]` container constraint. The article fills the full available width. YouTube videos inside the rich text should also expand to full component width and height.

When `fullwidth` is `false` or absent, behaviour is unchanged.

---

## Current architecture

- `lib/webflow.ts` — Webflow API client; `getWebflowArticleBySlug(slug)` returns a `WebflowArticle` with `fieldData: { richtext?, es?, ... }`
- `components/WebflowRichText/index.tsx` — Server component. Fetches article by slug, renders HTML via `dangerouslySetInnerHTML`. Wraps content in `.webflow-richtext` div.
- `app/[lang]/[[...slug]]/page.tsx` (line 169) — Renders `<WebflowRichText>` inside `<article className="relative max-w-[900px] mx-auto">`
- `app/globals.css` — Has `.webflow-richtext` CSS block

The Webflow `natgeo_articles` collection has a `fullwidth` boolean field in its `fieldData`.

---

## Implementation

### 1. Update `lib/webflow.ts` — add `fullwidth` field

```ts
interface WebflowArticle {
  id: string;
  lastPublished: string;
  fieldData: {
    name: string;
    slug: string;
    richtext?: string;
    es?: string;
    fullwidth?: boolean;   // ← add this
  };
}
```

Also update `getWebflowArticleBySlug` return type to expose `fullwidth`. No other changes to the fetch logic.

### 2. Update `components/WebflowRichText/index.tsx` — pass fullwidth through

```ts
interface Props {
  slug: string;
  locale: SimpleLocale;
  textColor?: string;
  backgroundColor?: string;
  fullwidth?: boolean;  // ← add this
}
```

Apply a modifier class when `fullwidth` is true:

```tsx
<div
  className={`webflow-richtext${fullwidth ? ' webflow-richtext--fullwidth' : ''}`}
  style={{ color: textColor, backgroundColor }}
  dangerouslySetInnerHTML={{ __html: html }}
/>
```

Also return the `fullwidth` flag from the fetch so the caller can use it:

```ts
const fullwidth = article?.fieldData.fullwidth ?? false;
```

Pass it as a prop or derive it inside the component from the fetched data. Since `WebflowRichText` is a server component that already fetches the article, the simplest approach is to derive it internally:

```ts
const fullwidth = article?.fieldData.fullwidth ?? false;

return (
  <div
    className={`webflow-richtext${fullwidth ? ' webflow-richtext--fullwidth' : ''}`}
    ...
  />
);
```

### 3. Update `app/[lang]/[[...slug]]/page.tsx` — remove max-width when fullwidth

The `<article>` wrapper has `max-w-[900px] mx-auto` hardcoded. This needs to be dynamic. However, since `WebflowRichText` is a server component that fetches its own data, the cleanest approach is to handle the layout **inside** `WebflowRichText` and rely solely on the CSS modifier class.

Do NOT change `page.tsx`. Instead, let the CSS modifier class override the container constraints (see step 4).

### 4. Update `app/globals.css` — add fullwidth modifier

Add below the existing `.webflow-richtext` block:

```css
/* ─── Webflow richtext — fullwidth variant ─────────────────────────── */
.webflow-richtext--fullwidth {
  max-width: 100%;
  padding-left: clamp(1rem, 4vw, 3rem);
  padding-right: clamp(1rem, 4vw, 3rem);
}

/* Videos go full-width and full component-height when fullwidth is active */
.webflow-richtext--fullwidth .w-richtext-figure-type-video > div {
  padding-bottom: 56.25%; /* 16:9 — component height, not viewport */
  width: 100%;
}

.webflow-richtext--fullwidth .w-richtext-figure-type-video iframe {
  width: 100%;
  height: 100%;
}

/* Images go full-width too */
.webflow-richtext--fullwidth .w-richtext-figure-type-image img {
  max-width: 100%;
  width: 100%;
}
/* ─────────────────────────────────────────────────────────────────── */
```

**Padding rationale:** Use `clamp(1rem, 4vw, 3rem)` — organic breathing room on both desktop and mobile without hard pixel values. This follows the "room to breathe" principle from the design brief.

### 5. Mobile

Full-width articles remain full-width on mobile — no special mobile override needed. The `clamp()` padding already handles small screens gracefully.

---

## What NOT to touch

- `components/RichText/index.tsx` — unrelated
- `Map3DClient.tsx` — do not touch
- `animations/SmoothScrolling.tsx` — do not modify
- Prismic custom types — no changes

---

## Files to modify

| File | Change |
|------|--------|
| `lib/webflow.ts` | Add `fullwidth?: boolean` to `WebflowArticle.fieldData` |
| `components/WebflowRichText/index.tsx` | Derive `fullwidth` from fetched data, apply CSS modifier class |
| `app/globals.css` | Add `.webflow-richtext--fullwidth` CSS block |

---

## Done looks like

- [ ] Articles with `fullwidth: true` in Webflow render without `max-w-[900px]` constraint
- [ ] Articles with `fullwidth: false` or no value render exactly as before
- [ ] YouTube videos inside fullwidth articles expand to full width with `padding-bottom: 56.25%` (responsive 16:9)
- [ ] Mobile: fullwidth articles are still full-width with organic horizontal padding
- [ ] No TypeScript errors
- [ ] `.webflow-richtext--fullwidth` CSS class is applied when `fullwidth === true`
- [ ] Existing tests still pass
