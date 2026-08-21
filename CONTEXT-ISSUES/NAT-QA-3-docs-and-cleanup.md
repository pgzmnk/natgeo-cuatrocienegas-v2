# CONTEXT-NAT-QA-3 — Documentation refresh, dependency correctness, safe dead code

> Read CONTEXT.md before this file.
> First PR of the pre-launch QA clinic. Deliberately zero visual risk — it ships before
> screenshot baselines exist, so nothing here may change a pixel on an existing surface.

---

## Goal

Make `CONTEXT.md` trustworthy again, and fix two dependency defects. This goes first because
`CLAUDE.md` forces every agent to read `CONTEXT.md` before working — while it describes a slice
that no longer exists, it actively misleads every agent that follows.

Closes: QA-04 (partial), QA-11, QA-12.

---

## What changed

### 1. `CONTEXT.md` — corrections

| Was | Now |
|---|---|
| `GalleryCarousel` in the tree and documented as a slice | Removed — the directory does not exist. The gallery is a Lightroom iframe in `ArticleDrawerContent` / `WebflowRichTextClient`. |
| `Sequence` documented with `s3_bucket_url`, `end_fade_out`, `background_image`, `show_scroll_indicator` and 10 `text_items` sub-fields | Corrected to the real schema: `lottie_file`, `reversed`, `background_type`, `background_color`, `text_color`, `text_size`, `text_items{title, description, horizontal_position, y_position}` |
| "Sequence locks `body.overflow` during image preload — intentional" | Removed. That belonged to the S3-frame implementation. The live scroll-lock sites are now named explicitly. |
| `MapOverview`, `FooterMap`, `TextImage` undocumented | Documented with their real schemas |
| `nav_title` / `nav_icon` undocumented | Documented, including the two variations that omit them and so render unlabelled in `SectionNav` |
| components tree listed 3 entries | Expanded to reflect the ~30 files actually there |
| "Tests (to be added)" | Replaced with what exists — **including that CI is disabled**, and that the "marker click" test does not click a marker |
| No env var documentation anywhere in the repo | New **Environment variables** section |
| — | New **Known gaps and dead code** section |

### 2. `components/ArticleHero.tsx:11` — undeclared dependency

Imported `framer-motion`, which is **not** in `package.json`. It resolved only transitively through
`motion`, so any lockfile regeneration or hoisting change would have broken the article hero.

Changed to `motion/react`. Verified that `motion@12.23.24` depends on `framer-motion@^12.23.24` and
re-exports `motion`, `useScroll`, and `useTransform` identically — so this is an import-path change
with no behavioural or visual effect. It also stops two copies of the Motion runtime shipping.

### 3. `package.json` — removed 4 unused dependencies

`keen-slider`, `react-fast-marquee`, `@dotlottie/react-player`, `@lottiefiles/dotlottie-react` —
each verified at **zero** imports across all `.ts`/`.tsx`. 36 packages left the tree.
`lottie-web` was checked and **kept** — `Sequence` uses it.

### 4. Deleted `tests/e2e/fixtures/page.ts`

Zero importers, and the source of 2 of the repo's 18 lint errors.

---

## Deliberately NOT done — flagged for PG

Recorded in CONTEXT.md's new "Known gaps" section rather than acted on:

- **`hooks/usePerformanceDetection.ts` is dead but must be KEPT.** It computes `shouldReduceMotion`
  and is the intended foundation for `NAT-A11Y-2`. A naive dead-code pass would delete it.
- **`slices/TextImage/` is unregistered.** `slices/index.ts` is Slice Machine-generated
  ("DO NOT EDIT"), so this needs the generator re-run, not a hand edit.
- **`ArticleNavigation`, `ScrollProgressBar`, `AnimatedText`** are built but never mounted.
  Deleting them discards real work — PG's call, not an agent's.
- **`console.error` calls left alone.** They are legitimate error logging in catch blocks; removing
  them would reduce observability. The `console.log`s are already `isDebugMode`-gated.

---

## Files in scope

| File | Action |
|---|---|
| `CONTEXT.md` | Corrections + 2 new sections |
| `CONTEXT-ISSUES/NAT-QA-3-docs-and-cleanup.md` | This file |
| `components/ArticleHero.tsx` | One import line |
| `package.json` / `package-lock.json` | Remove 4 unused deps |
| `tests/e2e/fixtures/page.ts` | Deleted |

## Do NOT touch

- `components/map/**` — presentational-only carve-out; nothing here needs it
- `Map3DClient.tsx`, `SmoothScrolling.tsx`, `usePinnedScroll.ts`, `public/theatre/*.json`
- `slices/index.ts` — generated
- Any Prismic schema in `customtypes/`
- `app/globals.css` — reserved; must be serialized across PRs

---

## Verification

- [x] `npx tsc --noEmit` — 0 errors (unchanged)
- [x] `npx eslint .` — 35 problems / **16 errors**, down from 37 / 18; the 2 removed are exactly the deleted fixture's
- [x] `npx next build` — succeeds, 35 static pages generated
- [x] `npx next start` — `/` 307s to `/en`; `/en` and `/es` return 200; all 6 home slices render; a bad slug returns 404
- [x] No file touched that renders differently on any existing surface

### Incidental discovery

Prismic needs **no** access token — the repo is public and resolved by name. The app builds and
serves real content with no `.env` at all. Only Webflow (article bodies) and Mapbox (the two
narrative map slices) require credentials. This means axe scans and screenshot baselines for the
Prismic-driven surfaces can run in CI today, without waiting on secrets.

Runtime confirmation of **A11Y-01** was captured while verifying: `curl /es` returns
`<html lang="en">`. That finding is now observed, not inferred.
