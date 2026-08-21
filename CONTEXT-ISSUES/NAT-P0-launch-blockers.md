# CONTEXT-NAT-P0 — Four one-line launch blockers

> Read CONTEXT.md before this file.
> Second PR of the pre-launch QA clinic. Every change here is one line of behaviour.
> Zero visual effect, so it ships before screenshot baselines exist.

---

## Goal

Fix four P0 defects that are each a single line, each independently verified at runtime, and each
invisible to the current toolchain (`tsc` is clean and none of these produce a lint error).

Closes: A11Y-01, A11Y-02, A11Y-10 (new), QA-16 (new).

---

## Fix 1 — Every Spanish page declared `lang="en"` (A11Y-01)

`app/layout.tsx` hardcoded `<html lang="en">`. The `[lang]` layout is nested inside it and cannot
set `<html>`, so all `/es/*` content was announced to screen readers as English, and search engines
were told the Spanish site was English.

Derived the language from the `x-pathname` header that `middleware.ts` already attaches, in a small
`resolveDocumentLang()` helper. Verified empirically that this header **is** readable from a server
component — `app/[lang]/layout.tsx` already depends on it for its home/map branching, and that
branching demonstrably works.

| Route | Before | After |
|---|---|---|
| `/en` | `lang="en"` | `lang="en"` |
| `/es` | `lang="en"` | `lang="es"` |
| `/es/feedback` | `lang="en"` | `lang="es"` |
| `/en/map` | `lang="en"` | `lang="en"` |

## Fix 2 — `PressableButton` was keyboard-inoperable (A11Y-02)

It fired `onPress` from `onMouseUp` and `onTouchEnd` only. Neither fires for keyboard input, so
Enter and Space did nothing. This affected all three Navbar buttons and the language switcher.

Moved activation to `onClick`, which a native `<button>` fires for mouse, touch (synthesised), and
keyboard alike — a single path covering every input method. The pointer handlers now drive the
pressed *visual* only, and no longer call `onPress`, so mouse and touch cannot double-fire.

## Fix 3 — The language switcher had no accessible name (A11Y-10, new)

`LanguageSwitch.tsx:131` passed `aria-label="Select language"` to `PressableButton`, whose prop is
`ariaLabel`. The component does not spread rest props, so the attribute was silently dropped and the
button shipped with no accessible name — a screen reader announced only "button". The `title`
attribute rendered, which is why the string appeared in the HTML and masked the problem.

**Why this survived review and CI:** TypeScript deliberately skips excess-property checking on
hyphenated JSX attributes, because they cannot be valid identifiers. `aria-label` on a custom
component is therefore accepted silently and *cannot* be caught by the type system. Worth knowing —
it is a whole class of invisible bug.

Swept the codebase for the same mistake. The only other hyphenated props on custom components go to
`TransitionLink`, which does forward them (the Navbar home link's `aria-label` renders correctly).

## Fix 4 — `/sitemap.xml` was unreachable (QA-16, new)

`isSpecialFile()` in `middleware.ts` whitelists paths that bypass the locale redirect. It lists
`/robots.txt` and six PWA files that **do not exist in this repo**, but omits `/sitemap.xml`.

So `/sitemap.xml` was caught by the catch-all locale redirect, 307'd to `/en/sitemap.xml`, and
404'd — while `robots.ts` advertises `Sitemap: https://www.cuatrocienegas.com/sitemap.xml` to
crawlers. At launch, Google would have read robots.txt, followed that URL, and hit a 404. Prismic
currently holds 18 articles, 2 home pages and 1 page that would never have been sitemap-indexed.

| | Before | After |
|---|---|---|
| `/sitemap.xml` | 307 → `/en/sitemap.xml` → **404** | **200**, 21 `<loc>` entries |

---

## Files in scope

| File | Change |
|---|---|
| `app/layout.tsx` | `resolveDocumentLang()` helper; `<html lang={lang}>` |
| `components/PressableButton.tsx` | Activation moved to `onClick`; pointer handlers become visual-only |
| `components/LanguageSwitch.tsx` | `aria-label` → `ariaLabel` (one word) |
| `middleware.ts` | Add `/sitemap.xml` to the bypass whitelist |

## Do NOT touch

- `components/map/**` — presentational-only carve-out; nothing here needs it
- `Map3DClient.tsx`, `SmoothScrolling.tsx`, `usePinnedScroll.ts`, `public/theatre/*.json`
- `slices/index.ts` — generated
- Any Prismic schema in `customtypes/`
- `app/globals.css` — reserved; serialized across PRs

---

## Verification

Static: `tsc --noEmit` 0 errors · `eslint` unchanged at 16 errors / 19 warnings · `next build`
succeeds, 35 static pages.

Runtime, driven through Chromium against a production build. The same suite was run against the
**pre-fix** commit to prove each fix changes behaviour and introduces no regression:

| Check | Pre-fix | Post-fix |
|---|---|---|
| Enter activates "Go to map" | FAIL — no navigation | **PASS** |
| Space activates "Go to map" | FAIL — no navigation | **PASS** |
| Mouse click still navigates | PASS | **PASS** |
| Language switcher has an accessible name | FAIL — 0 found | **PASS** |
| Enter opens the language dropdown | FAIL — element not findable | **PASS** |
| `/es` serves `lang="es"` | FAIL — `lang="en"` | **PASS** |
| `/sitemap.xml` reachable | FAIL — 404 | **PASS** — 21 entries |

Also confirmed unchanged: `/en` keeps its home-only `pt-8 md:pt-10` wrapper, `/en/feedback` does
not, a bad slug still 404s, and `/robots.txt` still returns 200.

**One note on methodology.** An early instrumented check counted 2 `framenavigated` events per click
and looked like a double-fire. Running the identical suite against the pre-fix build produced the
same count, so it is an artifact of how Next's client-side view transition reports navigation, not
a regression introduced here. Worth recording because the naive reading would have been a false
positive — the same one-in-three rate the assessment pilot saw.
