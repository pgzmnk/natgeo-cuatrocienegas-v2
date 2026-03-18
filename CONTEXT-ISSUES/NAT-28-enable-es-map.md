# CONTEXT-NAT-28 — Enable /es/map (Spanish map route)

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-28 only. Do not touch anything outside this scope.

---

## What to fix

Three problems:

1. **Router doesn't recognize `/es/mapa`** — navigating to `cienegas.org/es/mapa` returns 404 because the universal slug router only checks for the literal string `"map"`, not the localized `"mapa"`. we want to use map, not mapa. ensure this link is the one used across every reference in the site. 
2. **MapOverview CTA hardcodes `/map`** — the "Explore" button in the `MapOverview` slice always navigates to `/${locale}/map`, even when the locale is `es`.
3. Any english content hardcoded into the drawer (headers, ai description, weather, titles), hardcode it into spanish so it shows up in /es

---

## Architecture: how i18n routing works today

**`i18n.ts`** — defines `SimpleLocale` (`"en"` | `"es"`) and `getFullLocale` / `getSimpleLocale`. Does NOT define URL segment mapping.

**`utils/documentType.ts`** — contains `getDocumentType()` which inspects the slug array and returns the Prismic document type. Line 93 currently:
```ts
if (slug.length === 1 && slug[0] === 'map') return PrismicDocumentType.MAP;
```
This only recognizes `"map"`. Spanish users hitting `/es/mapa` get an unrecognized slug, which falls through to a Prismic `page` lookup that returns nothing → 404.

**`utils/getLocales.ts`** — already has a `sectionMap` with the correct mapping:
```ts
const sectionMap: Record<string, Record<string, string>> = {
  en: { article_post: 'articles', map: 'map' },
  es: { article_post: 'articulos', map: 'mapa' }
};
```
This is used as a fallback URL constructor elsewhere but is NOT consulted by the router.

**Components already handling this correctly:**
- `Navbar.tsx` (line 132): `router.push(\`/${locale}/${locale === 'es' ? 'mapa' : 'map'}\`)`
- `Footer.tsx` (line 93): same ternary
- `ArticleHero.tsx` (lines 86, 176): `const mapPath = locale === 'es' ? 'mapa' : 'map'`

**Components NOT handling this correctly:**
- `slices/MapOverview/index.tsx` (line ~382): `router.push(\`/${locale}/map\`)` — always English path

---

## Files to modify

### 1. `utils/documentType.ts` — MODIFY

Add `'mapa'` to the map slug detection so the router recognizes both:

Before:
```ts
if (slug.length === 1 && slug[0] === 'map') return PrismicDocumentType.MAP;
```

After:
```ts
if (slug.length === 1 && (slug[0] === 'map' || slug[0] === 'mapa')) return PrismicDocumentType.MAP;
```

This single change makes `/es/mapa` resolve to the map page — no other changes needed to the routing chain, since `app/[lang]/[[...slug]]/page.tsx` already handles `PrismicDocumentType.MAP` by rendering the map page component.

### 2. `slices/MapOverview/index.tsx` — MODIFY

Find the Explore button handler (currently hardcodes `/map`). Make it locale-aware using the same pattern as Navbar/Footer:

Before:
```ts
router.push(`/${locale}/map`);
```

After:
```ts
router.push(`/${locale}/${locale === 'es' ? 'mapa' : 'map'}`);
```

### 3. `app/[lang]/map/page.tsx` — MODIFY

The `generateMetadata` function sets incorrect alternate URLs (always `/es/map` instead of `/es/mapa`). Fix the alternates:

Before:
```ts
alternates: { en: `${baseUrl}/en/map`, es: `${baseUrl}/es/map` }
```

After:
```ts
alternates: { en: `${baseUrl}/en/map`, es: `${baseUrl}/es/mapa` }
```

Also fix the `currentUrl` which currently always uses `/map` regardless of locale:
```ts
const currentUrl = `${baseUrl}/${lang}/${lang === 'es' ? 'mapa' : 'map'}`;
```

---

## What NOT to touch

- `utils/getLocales.ts` — already correct, leave as-is
- `Navbar.tsx` — already correct
- `Footer.tsx` — already correct
- `ArticleHero.tsx` — already correct
- `Map3DClient.tsx` — do not touch
- `animations/SmoothScrolling.tsx` — do not touch

---

## Done looks like

- [ ] `https://cienegas.org/es/mapa` loads the 3D map (no 404)
- [ ] `https://cienegas.org/en/map` still loads the 3D map (no regression)
- [ ] MapOverview "Explore" button on Spanish locale navigates to `/es/mapa`
- [ ] MapOverview "Explore" button on English locale still navigates to `/en/map`
- [ ] `generateMetadata` in `app/[lang]/map/page.tsx` emits `es: .../es/mapa` in alternates
- [ ] No TypeScript errors
