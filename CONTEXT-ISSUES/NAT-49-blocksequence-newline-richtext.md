# CONTEXT-NAT-49 — Bug: BlockSequence should respect newlines in rich text

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-49 only. Do not touch anything outside this scope.

---

## Goal

In the `BlockSequence` slice, Prismic rich text phrases that contain a blank line between paragraphs do not render with visible spacing — paragraphs appear back-to-back.

---

## Root cause

Prismic encodes blank lines as empty paragraph nodes: `{ type: "paragraph", text: "", spans: [] }`. Empty `<p>` elements render with zero intrinsic height; only their CSS bottom margin creates any gap — which is not reliably present in this context.

---

## Fix

**File:** `components/RichText/index.tsx`

In the `paragraph` renderer, detect when `children` is empty and render a `<br>` instead of an empty `<p>`. A `<br>` inserts exactly one line-height of space, matching the user's intent.

```tsx
// Inside the paragraph renderer:
paragraph: ({ children }) => {
  const isEmpty = !children || (Array.isArray(children) && children.every(c => !c));
  if (isEmpty) return <br />;
  return <p>{children}</p>;
},
```

> Adjust the empty-check logic to match the actual type of `children` in this renderer.

---

## Critical constraint

A **previous fix attempt** caused all spaces between words to disappear. That regression came from modifying `extractTextFromChildren` / `buildLineBreakSegments`.

**Do NOT touch those functions.** Only modify the `paragraph` renderer to add an empty-children guard.

---

## Rule summary

| Input | Output |
|---|---|
| Soft line break within a paragraph | `<br>` tag |
| Blank paragraph block between paragraphs | `<br>` spacer (the fix) |

---

## What NOT to touch

- `extractTextFromChildren` in `components/RichText/index.tsx`
- `buildLineBreakSegments` in `components/RichText/index.tsx`
- `slices/BlockSequence/index.tsx` — do not change the slice
- Any other slice components
- `animations/SmoothScrolling.tsx`

---

## Verification

- [ ] BlockSequence phrases with blank lines between paragraphs render with visible vertical spacing
- [ ] Words within paragraphs still have normal spacing (no regression)
- [ ] Soft line breaks (within a paragraph) still render as `<br>`
- [ ] RichText elsewhere on the site is unaffected
- [ ] `npm run build` passes with no TypeScript errors
