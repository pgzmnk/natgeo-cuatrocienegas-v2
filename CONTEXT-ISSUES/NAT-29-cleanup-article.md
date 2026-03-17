# CONTEXT-NAT-29 — Cleanup article

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-29 only. Do not touch anything outside this scope.

---

## What to fix

Two issues with article rendering in the drawer:

1. **Title clips when drawer is narrow** — `ArticleHero` in the desktop drawer uses viewport-breakpoint font sizes (`xl:text-9xl` = 128px). At a 1920px viewport with the drawer in inset mode (33vw ≈ 640px), the `xl:` breakpoint fires and produces a title that overflows the narrow container.

2. **Webflow richtext too narrow in full-width drawer** — `.webflow-richtext` in `app/globals.css` has `max-width: 720px`. When the drawer expands to full (80vw ≈ 1536px), the richtext column stays 720px wide with large empty margins on both sides.

Also: **debug telemetry code** exists in `ArticleDrawer.tsx` and `ArticleDrawerContent.tsx` that should be removed as part of this cleanup.

---

## Architecture

### ArticleDrawer (`components/map/ArticleDrawer.tsx`)

Desktop drawer sizes:
```ts
const DESKTOP_INSET_W = '33vw';  // default open state
const DESKTOP_FULL_W = '80vw';   // expanded state
```

The desktop drawer renders `ArticleDrawerContent` with NO `compact` prop (defaults to `false`). Mobile renders it with `compact={true}`.

### ArticleDrawerContent (`components/map/ArticleDrawerContent.tsx`)

Renders `<ArticleHero ... compact={compact} />` followed by the Webflow richtext div (`.webflow-richtext`).

### ArticleHero title sizes (`components/ArticleHero.tsx`)

**Full layout (compact=false, desktop default):**
```tsx
// h1 (heading1):
"font-bamba-bold text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-bold leading-none"
```
- At viewport ≥ 1280px (`xl:`), this renders at `text-9xl` = 128px
- In a 640px drawer container, 128px text overflows

**Compact layout (compact=true, mobile):**
```tsx
// h1 (heading1):
"font-bamba-bold text-2xl sm:text-3xl md:text-4xl font-bold leading-tight"
```
- Maximum 2.25rem (36px) at md+ — fits any drawer width

### Webflow richtext width (`app/globals.css`, line 150)

```css
.webflow-richtext {
  max-width: 720px;
  margin: 0 auto;
  padding: 4rem 1.5rem 8rem;
  ...
}
```

This `max-width: 720px` is applied globally to both:
- Standalone article pages (via `app/[lang]/[[...slug]]/page.tsx`)
- The drawer's richtext div in `ArticleDrawerContent`

720px is appropriate for standalone article pages (reading line length). In the 80vw full drawer at 1920px (≈1536px wide), 720px leaves ~816px unused.

---

## Debug/telemetry code to remove

**`components/map/ArticleDrawer.tsx`** (lines 214-231):
- `BackToStoriesButton` contains a large debug `useEffect` that fires `fetch()` requests to `http://127.0.0.1:7884/ingest/...`
- Remove the entire `// #region agent log` block (lines 215-231)
- Keep only the `const btnRef = React.useRef<HTMLButtonElement>(null)` and the return statement

**`components/map/ArticleDrawerContent.tsx`**:
- Line 105: `const _dbg = (msg, data) => fetch('http://127.0.0.1:7884/...')` inside `activateEmbeddedScripts`
- Line 106: `_dbg('activateEmbeddedScripts called', ...)` call
- Lines 115-117: inner `// #region agent log` with `_dbg('script-exec', ...)` call
- Line 195: `fetch('http://127.0.0.1:7884/...')` in the richtext useEffect
- Remove all of these debug blocks

---

## Files to modify

### 1. `components/ArticleHero.tsx` — fix title sizing in drawer context

**Option A (simplest): pass `compact={true}` to desktop drawer too.**

In `components/map/ArticleDrawer.tsx` (lines 318-325), the desktop content is:
```tsx
const desktopContent = slug ? (
    <ArticleDrawerContent
        slug={slug}
        lang={lang}
        scrollContainerRef={desktopScrollRef as React.RefObject<HTMLElement>}
        onClose={onClose}
    />
) : children;
```

Add `compact={true}`:
```tsx
const desktopContent = slug ? (
    <ArticleDrawerContent
        slug={slug}
        lang={lang}
        scrollContainerRef={desktopScrollRef as React.RefObject<HTMLElement>}
        onClose={onClose}
        compact={true}
    />
) : children;
```

This uses the compact hero layout (smaller title, image with text overlay at top) in all drawer contexts. The full-page hero layout (giant full-screen) is only rendered on standalone article pages (`/en/articles/[uid]`), which is the correct distinction.

> **Note:** The compact layout uses `min-h-[140px]` image with text overlay. Verify visually that this looks acceptable at 33vw and 80vw drawer widths.

**Option B (alternative): add `clamp()`-based font sizes to the full layout.**

If the full hero aesthetic is desired in the large drawer, add a container-query or replace the Tailwind breakpoint classes with `clamp()`:

```tsx
// h1 — instead of text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl
style={{ fontSize: 'clamp(1.5rem, 4vw, 4rem)' }}
```

This caps at 4rem (64px) regardless of viewport. Option A is preferred for simplicity.

### 2. `app/globals.css` — fix richtext width in full drawer

Change `.webflow-richtext` `max-width` from a fixed pixel value to percentage-based with a cap:

Before:
```css
.webflow-richtext {
  max-width: 720px;
  margin: 0 auto;
  padding: 4rem 1.5rem 8rem;
  ...
}
```

After:
```css
.webflow-richtext {
  max-width: min(720px, 100%);
  margin: 0 auto;
  padding: 4rem 1.5rem 8rem;
  ...
}
```

`min(720px, 100%)` is equivalent at narrow widths but doesn't change behavior when the parent is wider. To actually let it expand in the full drawer, set `max-width: 100%` and control the reading width via padding instead:

```css
.webflow-richtext {
  max-width: 100%;
  width: 100%;
  margin: 0 auto;
  padding: 4rem clamp(1.5rem, 8%, 4rem) 8rem;
  ...
}
```

This uses `clamp()` for padding — at narrow widths (drawer inset ≈640px) it's `1.5rem`, at wide widths (full drawer ≈1536px) it's `4rem`. The text naturally fills the available width minus padding.

For standalone article pages, the containing column in `app/[lang]/[[...slug]]/page.tsx` should be constrained:

In `app/[lang]/[[...slug]]/page.tsx` article rendering, wrap `<WebflowRichText>` in a max-width container:
```tsx
<article className="relative max-w-[900px] mx-auto">
  <WebflowRichText ... />
</article>
```

This maintains good reading width on full-page articles while allowing the drawer richtext to fill naturally.

### 3. `components/map/ArticleDrawer.tsx` — remove debug code

Remove `// #region agent log` block (lines 214-231 inside `BackToStoriesButton`):

Before:
```tsx
const BackToStoriesButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    // #region agent log
    const btnRef = React.useRef<HTMLButtonElement>(null);
    React.useEffect(() => {
        // ... large debug block with fetch() calls to localhost:7884 ...
    }, []);
    // #endregion
    return (
        <button
            ref={btnRef}
            ...
```

After:
```tsx
const BackToStoriesButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    return (
        <button
            ...
```

### 4. `components/map/ArticleDrawerContent.tsx` — remove debug code

Remove `_dbg` helper and all `// #region agent log` blocks from `activateEmbeddedScripts` and the richtext `useEffect`.

---

## What NOT to touch

- `ArticleHero.tsx` compact layout implementation — leave as-is
- `ArticleHero.tsx` full layout (non-compact) — only change if going with Option B
- `ArticleDrawer.tsx` sizing constants (`DESKTOP_INSET_W`, `DESKTOP_FULL_W`) — do not change
- `animations/SmoothScrolling.tsx` — do not modify
- `Map3DClient.tsx` — do not touch

---

## Done looks like

- [ ] Desktop drawer: article title does not clip or overflow at 33vw (inset) or 80vw (full) widths
- [ ] Fullwidth drawer (80vw): Webflow richtext fills the wider panel — no narrow column with large empty margins
- [ ] Inset drawer (33vw): richtext still reads well (not too wide, not cramped)
- [ ] Standalone article page (`/en/articles/[uid]`): richtext column unchanged (still reads well at ~720px max)
- [ ] Debug `fetch()` calls to `localhost:7884` removed from `ArticleDrawer.tsx` and `ArticleDrawerContent.tsx`
- [ ] No TypeScript errors
- [ ] No console errors
