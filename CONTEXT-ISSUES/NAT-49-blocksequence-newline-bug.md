# CONTEXT-NAT-49 — Bug: BlockSequence should respect newlines in rich text

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-49 only. Do not touch anything outside this scope.

---

## The bug

When a Prismic rich text field in a `BlockSequence` phrase has a blank line between paragraphs (i.e., two hard returns / empty paragraph block), the blank line does not appear in the rendered output — the two paragraphs run visually adjacent with only their bottom margin separating them, losing the intentional visual gap.

**Expected:** blank line between paragraphs renders as visible empty space (equivalent to an empty `<p>` or `<br>`)
**Actual:** paragraphs appear back to back

---

## Important: prior fix history

A previous attempt to fix this caused **all spaces between words to disappear**. That attempt almost certainly modified `extractTextFromChildren` or `buildLineBreakSegments` in `components/RichText/index.tsx`. Do not touch those functions. The space-stripping bug must not recur.

---

## Root cause

Prismic encodes an empty paragraph as a rich text block node of type `paragraph` with empty text content:
```json
{ "type": "paragraph", "text": "", "spans": [] }
```

When rendered, the `paragraph` component in `RichText` outputs:
```html
<p class="... mb-3 sm:mb-5 ..."></p>
```

Empty `<p>` elements render with zero intrinsic height — only their bottom margin creates space. But because the paragraph below also has top-no-margin, the result is that `mb-3` is the only gap — the deliberate visual blank line is lost.

Additionally, some CSS resets (including Tailwind's `preflight`) may collapse adjacent empty paragraph margins, making the gap even smaller than intended.

---

## Fix

In `components/RichText/index.tsx`, in the `paragraph` renderer, detect when `children` is empty (or contains only whitespace/null) and render a `<br>` instead of an empty `<p>`:

```tsx
paragraph: ({ children }) => {
  // Detect empty paragraph (Prismic blank-line node)
  const isEmpty = !children ||
    (Array.isArray(children) && children.every(c => c === null || c === false || c === '')) ||
    children === '';

  if (isEmpty) {
    // Render as a line-height spacer — consistent blank line
    return <br />;
  }

  // ... rest of existing paragraph rendering unchanged ...
}
```

**Why `<br>` and not `<p>&nbsp;</p>`:** A `<br>` inserts a single line-height worth of space, which matches the user's intent (one blank line). An `&nbsp;` paragraph creates a full paragraph-height gap which is too large.

---

## Constraint: do not change `renderWithLineBreaks`

The functions `renderWithLineBreaks`, `buildLineBreakSegments`, `textToLineBreakNodes`, `extractTextFromChildren` must not be changed. The previous space-stripping regression came from changes to this logic. Only the `paragraph` renderer needs modification.

---

## Files to modify

- `components/RichText/index.tsx` — add empty-paragraph guard in the `paragraph` renderer only

## Files NOT to touch

- `slices/BlockSequence/index.tsx` — do not change
- Any other component

---

## Done looks like

- [ ] A Prismic rich text phrase with two paragraphs separated by a blank line renders with visible blank-line spacing in `BlockSequence`
- [ ] All spaces between words are preserved (no regression)
- [ ] Inline formatting (bold, italic, links) in non-empty paragraphs still works
- [ ] Empty paragraph `<br>` renders in all `RichText` usage contexts (not just BlockSequence)
- [ ] No TypeScript errors
