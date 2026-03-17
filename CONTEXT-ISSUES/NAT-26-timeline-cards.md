# CONTEXT-NAT-26 — Timeline cards styling

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-26 only. Do not touch anything outside this scope.

---

## What to change

In the `HorizontalScroll` slice (timeline), update the card styling:

1. **Year font** — make larger, switch to Bamba Bold theme font
2. **Theme color** — change from yellow (`#FFCE00`) to pink (`var(--color-pink)`)
3. **Description** — don't truncate (`line-clamp-2` → no clamp or larger clamp)
4. **Title and description fonts** — introduce smart/responsive sizes instead of fixed `text-sm`

---

## Current card structure

**File:** `slices/HorizontalScroll/index.tsx`

### Card dimensions (lines 56-63)
```ts
const CARD_WIDTH_MOBILE = 300;   // px
const CARD_WIDTH_DESKTOP = 420;  // px
const CARD_ASPECT_RATIO = 9 / 16;
```

### Year indicator (top of each card, outside the card container, lines 317-325)
```tsx
<span className={`block font-bold whitespace-nowrap text-center text-xl
  transition-colors duration-300
  ${i === activeIdx ? 'text-[#FFCE00]' : 'text-white'}`}>
  {item.year}
</span>
```
- Size: `text-xl` (1.25rem / 20px)
- Active color: `#FFCE00` (yellow)
- Inactive: white, scaled/faded via GSAP
- Font: no explicit class — inherits default (body/averia)

### Card inner content (lines 345-366)
```tsx
<div className="bg-[#1a1a1a] rounded-2xl overflow-hidden w-full h-full flex flex-col">
  {/* Image fills upper portion */}
  <div className="flex-1 ...">
    <Image fill className="object-cover" ... />
  </div>

  {/* Content wrapper */}
  <div className="p-4 flex-shrink-0">
    {/* Year subtitle */}
    <div className={`${subFont} ${subWeight} line-clamp-1 text-sm text-left text-white mb-1`}>
      <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', animated: false, maxWidth: '100%' }} />
    </div>

    {/* Description */}
    <div className={`${descFont} ${descWeight} line-clamp-2 text-sm text-left`}>
      <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.7)', animated: false, maxWidth: '100%' }} />
    </div>

    {/* Footer: Read more + share */}
    <div className="border-t border-white/10 pt-3 mt-3 flex justify-between items-center">
      <TransitionLink ... className="text-sm font-medium text-[#FFCE00] font-poppins">
        Read more →
      </TransitionLink>
      {/* Share button */}
    </div>
  </div>
</div>
```

### Font configuration (lines 42-54, 338-341)
```ts
const FONTS = { switzer: 'font-switzer', bamba: 'font-bamba-bold', averia: 'font-averia-serif-libre', inter: 'font-inter' };
const WEIGHTS = { normal: 'font-normal', bold: 'font-bold', light: 'font-light', medium: 'font-medium' };

// Computed from Prismic fields (with defaults):
const subFont = FONTS[item.year_subtitle_font_family] ?? 'font-switzer';   // default: switzer
const subWeight = WEIGHTS[item.year_subtitle_font_weight] ?? 'font-medium'; // default: medium
const descFont = FONTS[item.description_font_family] ?? 'font-inter';       // default: inter
const descWeight = WEIGHTS[item.description_font_weight] ?? 'font-normal';  // default: normal
```

### Pink color token
In `app/globals.css` `@theme` block:
```css
--color-pink: #ff6b8a; /* verify exact hex — use var(--color-pink) */
```
Used as `text-[var(--color-pink)]` or inline style `color: 'var(--color-pink)'`.

---

## Changes to make

### 1. Year indicator — larger size, Bamba font, pink active color

**File:** `slices/HorizontalScroll/index.tsx` (lines 317-325)

Before:
```tsx
<span className={`block font-bold whitespace-nowrap text-center text-xl
  transition-colors duration-300
  ${i === activeIdx ? 'text-[#FFCE00]' : 'text-white'}`}>
  {item.year}
</span>
```

After:
```tsx
<span className={`block font-bamba-bold whitespace-nowrap text-center text-3xl sm:text-4xl
  transition-colors duration-300
  ${i === activeIdx ? 'text-[var(--color-pink)]' : 'text-white'}`}>
  {item.year}
</span>
```

Changes:
- `text-xl` → `text-3xl sm:text-4xl` (larger, responsive)
- `font-bold` → `font-bamba-bold` (Bamba theme font)
- `text-[#FFCE00]` → `text-[var(--color-pink)]`

### 2. Description — remove `line-clamp-2`, add smart size

**File:** `slices/HorizontalScroll/index.tsx` (description container, ~line 354)

Before:
```tsx
<div className={`${descFont} ${descWeight} line-clamp-2 text-sm text-left`}>
```

After:
```tsx
<div className={`${descFont} ${descWeight} text-xs sm:text-sm leading-relaxed text-left`}>
```

Changes:
- Remove `line-clamp-2` — let description show fully
- Keep `text-sm` but make it responsive: `text-xs sm:text-sm`
- Add `leading-relaxed` for readability

### 3. Year subtitle — smarter size

**File:** `slices/HorizontalScroll/index.tsx` (year subtitle container, ~line 351)

Before:
```tsx
<div className={`${subFont} ${subWeight} line-clamp-1 text-sm text-left text-white mb-1`}>
```

After:
```tsx
<div className={`${subFont} ${subWeight} line-clamp-1 text-xs sm:text-sm text-left text-white mb-1`}>
```

Changes:
- `text-sm` → `text-xs sm:text-sm` (responsive)

### 4. "Read more" link — update color from yellow to pink

**File:** `slices/HorizontalScroll/index.tsx` (~line 358)

Before:
```tsx
className="text-sm font-medium text-[#FFCE00] font-poppins"
```

After:
```tsx
className="text-sm font-medium text-[var(--color-pink)] font-poppins"
```

### 5. Prismic defaults (optional, no schema change needed)

The Prismic `model.json` has `year_subtitle_font_family` defaulting to `"switzer"`. The changes above update the hardcoded fallback in code (`?? 'font-switzer'`) but do NOT change the Prismic schema. If an agent wants to update the Prismic field defaults to `bamba`/`averia`, that requires `npm run slicemachine` — coordinate with PG.

For now, the fallback defaults in code are sufficient and no schema changes are needed.

---

## What NOT to touch

- The scroll/animation logic in `HorizontalScroll` — only change CSS classes and font tokens
- `CARD_WIDTH_MOBILE`, `CARD_WIDTH_DESKTOP`, `CARD_ASPECT_RATIO` — do not change
- `GSAP` timeline logic — do not modify
- Any other slice components
- `animations/SmoothScrolling.tsx`

---

## Done looks like

- [ ] Year text is visibly larger (text-3xl / text-4xl) and uses Bamba Bold font
- [ ] Active year card shows pink color instead of yellow
- [ ] "Read more" link is pink instead of yellow
- [ ] Description text is not truncated (no `line-clamp-2`)
- [ ] Year subtitle and description use responsive font sizes (`text-xs sm:text-sm`)
- [ ] Card layout does not overflow or break at 300px mobile / 420px desktop width
- [ ] No TypeScript errors
- [ ] Existing scroll/GSAP animations still work correctly
