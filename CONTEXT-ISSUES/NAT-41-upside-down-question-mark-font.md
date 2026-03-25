# CONTEXT-NAT-41 — Fix ¿ glyph spacing in BambiBold-Custom.otf

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-41 only. Do not touch anything outside this scope.

---

## Goal

The inverted question mark (`¿`, U+00BF) in `BambiBold-Custom.otf` is missing its leading space — it renders too tight compared to the regular question mark (`?`). Fix by giving `¿` the same advance width as `?`.

---

## Scope

- **File to modify:** `public/fonts/BambiBold-Custom.otf` only
- Apply to all weights present in this file
- Do **NOT** modify `public/fonts/Bamba Bold.woff2` (separate file — not the custom one)
- No CSS or component changes needed

---

## Implementation approach

Use Python's `fonttools` library to copy the advance width from the `?` glyph to the `¿` glyph.

**Keep** the existing left side-bearing of `¿` (don't blindly copy LSB — outline geometry may differ); only match the advance width.

```python
from fontTools.ttLib import TTFont

font = TTFont("public/fonts/BambiBold-Custom.otf")
glyf = font["hmtx"].metrics

question_width, question_lsb = glyf["question"]        # ? glyph
_, inverted_lsb = glyf["questiondown"]                 # ¿ glyph — keep its LSB

glyf["questiondown"] = (question_width, inverted_lsb)  # copy advance width only

font.save("public/fonts/BambiBold-Custom.otf")
```

> Note: Glyph name for `¿` in most fonts is `questiondown`. Verify with `font.getBestCmap()[0x00BF]` if needed.

---

## What NOT to touch

- `public/fonts/Bamba Bold.woff2`
- Any CSS, Tailwind classes, or component files
- Any other font files

---

## Verification

- [ ] Open a Spanish-locale page in the browser (e.g. `/es/`) with a heading containing `¿`
- [ ] `¿` has visually the same leading space as `?`
- [ ] No other glyphs have changed appearance
- [ ] `npm run build` passes
