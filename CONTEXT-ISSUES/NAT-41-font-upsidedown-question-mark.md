# CONTEXT-NAT-41 — Fix spacing for inverted question mark in BambiBold-Custom.otf

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-41 only. Do not touch anything outside this scope.

---

## What to build

Modify `public/fonts/BambiBold-Custom.otf` so the inverted question mark (`¿`, Unicode U+00BF) has the same advance width and side-bearing spacing as the regular question mark (`?`, Unicode U+003F).

This is a font metrics fix only — no CSS or component changes.

---

## Background

The Linear issue includes a screenshot showing that `¿` appears too tight (no leading space) compared to `?`. The fix is to copy the horizontal metrics (advance width, left side-bearing, right side-bearing) from `?` to `¿` in the OTF file.

---

## Implementation approach

Use Python's `fonttools` library to programmatically copy glyph metrics.

### Script to run

```python
from fontTools.ttLib import TTFont

font = TTFont("public/fonts/BambiBold-Custom.otf")

# Get glyph names for ? and ¿
cmap = font.getBestCmap()
question_glyph = cmap.get(0x003F)   # '?'
inv_question_glyph = cmap.get(0x00BF)  # '¿'

if not question_glyph or not inv_question_glyph:
    raise ValueError(f"Glyphs not found: ? = {question_glyph}, ¿ = {inv_question_glyph}")

# Copy advance width from ? to ¿
hmtx = font['hmtx']
q_width, q_lsb = hmtx.metrics[question_glyph]
print(f"? → advance width: {q_width}, LSB: {q_lsb}")

inv_width, inv_lsb = hmtx.metrics[inv_question_glyph]
print(f"¿ → advance width (before): {inv_width}, LSB (before): {inv_lsb}")

# Set ¿ to same advance width as ?
# Keep the same LSB ratio (don't blindly copy LSB as glyphs may differ in outline bounds)
hmtx.metrics[inv_question_glyph] = (q_width, inv_lsb)

font.save("public/fonts/BambiBold-Custom.otf")
print("Saved.")
```

### Install fonttools if needed

```bash
pip install fonttools
```

### Run from repo root

```bash
python fix_font.py
```

---

## Scope

- **Only** `public/fonts/BambiBold-Custom.otf` is modified
- Apply to all weights present in this file (it is a single-weight OTF)
- The `.woff2` file (`public/fonts/Bamba Bold.woff2`) is a separate file and is **NOT** the custom one — do not touch it
- Do not modify any React component, CSS, or Prismic schema

---

## What to verify

After saving the font:
1. Open the repo in a browser (dev server) and find a heading that uses `¿` (e.g. a Spanish-locale page)
2. Compare visual spacing of `¿` with `?` — they should look equivalent
3. No other characters should be affected

---

## Files to modify

- `public/fonts/BambiBold-Custom.otf` — font metrics fix via fonttools script

## Files NOT to touch

- `public/fonts/Bamba Bold.woff2`
- `public/fonts/Boska-Variable.woff2`
- `public/fonts/Switzer-Variable.woff2`
- Any component, CSS, or config file

---

## Done looks like

- [ ] `¿` has the same advance width as `?` in `BambiBold-Custom.otf`
- [ ] Font renders with correct spacing in the browser on Spanish-locale pages
- [ ] No other glyphs are affected
- [ ] No TypeScript/build errors
