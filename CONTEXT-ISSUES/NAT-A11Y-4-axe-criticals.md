# CONTEXT-NAT-A11Y-4 — axe critical violations (non-visual)

> Read CONTEXT.md before this file.
> Third PR of the pre-launch QA clinic. Closes both **critical** axe rules.
> Zero visual change, so it ships before screenshot baselines exist.

---

## Goal

Close the two `critical`-impact rules from the axe baseline. Both are pure semantics — no pixel on
any surface moves — so neither waits on visual regression baselines.

Closes: the `button-name` and `image-alt` findings (8 of the baseline's 42 serious/critical
instances).

---

## Fix 1 — `button-name`: the carousel arrows had no accessible name

`HorizontalScroll`'s prev/next arrows are icon-only `<button>`s containing a bare chevron `<svg>`.
No text, no `aria-label`, no `title` — a screen reader announced only "button", twice, with nothing
to distinguish them.

- Added `aria-label` to both, **localised** via the existing `useLocale()` hook and a per-component
  `ARROW_LABELS` map, following the house pattern already used by `FooterMap` and `MapOverview`.
  English-only labels would have added to the ~45-string hardcoded-English debt (A11Y-09) during an
  accessibility fix, which seemed like the wrong trade for five extra lines.
- Added `aria-hidden="true"` to both chevron `<svg>`s so the decoration is not announced alongside
  the button's new name.

`useLocale()` widens its return to `string` rather than the `'en' | 'es'` union, so the lookup is
narrowed with a local `as SimpleLocale`. Fixing the hook's signature would benefit every caller but
touches a shared util used across several components — deliberately left for its own change.

## Fix 2 — `image-alt`: `BeforeAfter`'s hero images had no `alt` attribute at all

Both `PrismicNextImage` calls passed neither `alt` nor `fallbackAlt`. When the Prismic field has no
authored alt text, the component renders **no `alt` attribute whatsoever** — not even an empty one.

Added `fallbackAlt=""` to both, matching existing precedent at `HorizontalScroll:281`.
`@prismicio/next` types both `alt` and `fallbackAlt` as `""`-only; `fallbackAlt` is the correct one
here because authored alt text still wins when present.

### This is really a content gap — worth your attention

Querying Prismic directly:

| Locale | `before_image.alt` | `after_image.alt` |
|---|---|---|
| `en-us` | `null` | `null` |
| `es-mx` | `"before"` | `"after"` |

So English had nothing (hence the critical), and Spanish has non-descriptive English words on a
Spanish page. This PR guarantees the attribute always exists, which is the code-side fix and clears
the axe critical. It does **not** invent descriptions for photographs.

**Action for an editor:** author real alt text on both images in both locales. The slice's visible
`before_title` / `after_title` captions sit adjacent to the images, so `alt=""` is defensible in the
interim, but these are the slice's primary content and deserve real descriptions.

---

## Deliberately NOT in this PR

**`aria-prohibited-attr` (12 instances) — it is not application code.**

My first plan was to strip these `aria-label`s from the `<p>`/`<span>`/`<div>` elements axe flags.
That was wrong. `node_modules/gsap/SplitText.js` contains the `aria-label` and `aria-hidden`
handling itself (4 and 5 references), and this repo never passes an `aria` option — so SplitText
runs at its `aria: "auto"` default, which puts the original text in an `aria-label` on the parent
and marks every split line `aria-hidden`.

Removing those labels would leave **nothing** announced, because the visible pieces are already
hidden from assistive tech. It would make the site less accessible while turning the axe rule green
— the worst possible outcome.

The real fix is to configure SplitText and supply the accessible text another way (a visually-hidden
copy). That is coupled to the animation layer, which `NAT-A11Y-2` already owns. Moved there.

**`color-contrast` (22 instances)** — moves pixels, so it waits on screenshot baselines.

---

## Files in scope

| File | Change |
|---|---|
| `slices/HorizontalScroll/index.tsx` | `ARROW_LABELS` map + `useLocale()`; `aria-label` on both arrows; `aria-hidden` on both chevrons |
| `slices/BeforeAfter/index.tsx` | `fallbackAlt=""` on both `PrismicNextImage` calls |
| `CONTEXT-ISSUES/NAT-A11Y-4-axe-criticals.md` | This file |

## Do NOT touch

- `components/map/**` — presentational-only carve-out; nothing here needs it
- `Map3DClient.tsx`, `SmoothScrolling.tsx`, `usePinnedScroll.ts`, `public/theatre/*.json`
- `animations/AnimatedSubs.tsx` and SplitText configuration — reserved for `NAT-A11Y-2`
- `slices/index.ts` — generated
- Any Prismic schema in `customtypes/`
- `app/globals.css` — reserved; serialized across PRs

---

## Verification

Static: `tsc --noEmit` 0 errors · `eslint` unchanged (16 errors / 19 warnings) · `next build`
succeeds, 35 static pages.

axe re-run against a production build, home EN + ES, both viewports:

| Rule | Baseline | After |
|---|---|---|
| `button-name` (critical) | 4 | **0** |
| `image-alt` (critical) | 4 | **0** |
| `aria-prohibited-attr` (serious) | 4 | 4 — deferred to `NAT-A11Y-2` |
| `color-contrast` (serious) | 5 | 5 — waits on baselines |

Behavioural checks through Chromium:

- `/en` arrow exposes `aria-label="Next story"`; `/es` exposes `"Historia siguiente"` — localisation
  works, not just the attribute
- `BeforeAfter` images: `/en` now renders `alt=""` (attribute present where there was none);
  `/es` still renders the authored `"before"` / `"after"`, confirming `fallbackAlt` does not
  override authored content
