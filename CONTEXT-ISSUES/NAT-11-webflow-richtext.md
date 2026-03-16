# CONTEXT-NAT-11 — Articles: migrate body rich text from Prismic to Webflow CMS

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-11 only. Do not touch anything outside this scope.

---

## What to build

Replace all Prismic slice content in article body with a single rich text block fetched from Webflow CMS.

**Article page structure after this change:**
1. `ArticleHero` — unchanged, still driven entirely by Prismic `article_post` fields
2. Webflow rich text — fills the entire article body below the hero. No SliceZone. No slices.

The SliceZone is removed from article pages. All slices (`ArticleHeaderBlock`, `TwoColumns`, `MediaOverlay`, etc.) are ignored for article rendering going forward. Webflow is the sole source of body content.

---

## Architecture decisions

- **Webflow is rendering-only.** It is not the source of truth for article structure, metadata, hero, colors, or navigation. Prismic still owns all of that.
- **No fallback to Prismic.** If the Webflow fetch fails, render a friendly "content coming soon" message. Do not attempt to render Prismic slices as fallback.
- **CSS is plain and independent.** Webflow richtext styling lives in a dedicated CSS block in `globals.css` using `.webflow-richtext` wrapper class. Do not reuse or adapt `components/RichText/`. They are separate systems.
- **i18n (for now):** Webflow CMS items have two locale fields: `en` (English richtext HTML) and `sp` (Spanish richtext HTML). Render `en` for both locales for now. Leave a clear `// TODO: use sp field for es locale` comment so the Spanish path is obvious to fill in later.

---

## Webflow CMS data structure

The Webflow CMS collection item has `fieldData` with these relevant fields:

```ts
interface WebflowArticle {
  id: string;
  lastPublished: string;
  fieldData: {
    name: string;
    slug: string; // matches webflow_slug field in Prismic article_post
    en?: string;  // English richtext — pre-formatted HTML from Webflow
    sp?: string;  // Spanish richtext — placeholder for future use
  };
}
```

`en` and `sp` are raw HTML strings. Webflow serializes richtext to HTML before returning it in the API response — no parsing needed.

---

## Webflow HTML element classes

Webflow embeds specific CSS classes in richtext HTML that must be styled in this repo:

| Class | Meaning |
|---|---|
| `w-richtext-figure-type-image` | Figure wrapping an image |
| `w-richtext-figure-type-video` | Figure wrapping a video iframe |
| `w-richtext-align-center` | Center-aligned figure |
| `w-richtext-align-left` | Left-aligned figure |
| `w-richtext-align-right` | Right-aligned figure |

---

## Files to create / modify

### 1. `lib/webflow.ts` — NEW
Webflow API client. Adapted from `demo_webflowcloud/app/lib/webflow.ts`.

```ts
const COLLECTION_ID = process.env.WEBFLOW_COLLECTION_ID!;
const BASE = "https://api.webflow.com/v2";

interface WebflowArticle {
  id: string;
  lastPublished: string;
  fieldData: {
    name: string;
    slug: string;
    en?: string;
    sp?: string;
  };
}

function headers() {
  return {
    Authorization: `Bearer ${process.env.WEBFLOW_API_TOKEN}`,
    accept: "application/json",
  };
}

async function getAllItems(): Promise<WebflowArticle[]> {
  const res = await fetch(`${BASE}/collections/${COLLECTION_ID}/items`, {
    headers: headers(),
    next: { revalidate: 60 }, // ISR: revalidate every 60s
  });
  if (!res.ok) throw new Error(`Webflow fetch failed: ${res.status}`);
  const data = await res.json();
  return data.items;
}

export async function getWebflowArticleBySlug(
  slug: string
): Promise<WebflowArticle | null> {
  const items = await getAllItems();
  return items.find((item) => item.fieldData.slug === slug) ?? null;
}
```

**Environment variables required** (add to `.env.local` and Vercel):
- `WEBFLOW_API_TOKEN` — Bearer token for Webflow API v2
- `WEBFLOW_COLLECTION_ID` — The collection ID containing articles

### 2. `components/WebflowRichText/index.tsx` — NEW
Server component that fetches and renders Webflow richtext for a given slug.

```tsx
import { getWebflowArticleBySlug } from "@/lib/webflow";
import type { SimpleLocale } from "@/i18n";

interface Props {
  slug: string;
  locale: SimpleLocale;
  textColor?: string;
  backgroundColor?: string;
}

export default async function WebflowRichText({
  slug,
  locale,
  textColor = "#ffffff",
  backgroundColor,
}: Props) {
  let article = null;

  try {
    article = await getWebflowArticleBySlug(slug);
  } catch {
    // Webflow fetch failed
  }

  // TODO: use article.fieldData.sp for locale === "es" once Spanish content is ready
  const html = article?.fieldData.en;

  if (!html) {
    return (
      <div className="webflow-richtext webflow-richtext--empty" style={{ color: textColor }}>
        <p>Content coming soon.</p>
      </div>
    );
  }

  return (
    <div
      className="webflow-richtext"
      style={{ color: textColor, backgroundColor }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
```

### 3. `app/[lang]/[[...slug]]/page.tsx` — MODIFY
In the `ARTICLE_POST` branch (currently lines 154–196):

- Remove the `<SliceZone>` and `<ArticleNavigation>` blocks
- Add `<WebflowRichText>` below `<ArticleHero>`
- Pass `webflow_slug` from Prismic article data to `WebflowRichText`

Before (simplified):
```tsx
<ArticleHero data={articleData} locale={lang as SimpleLocale} />
<article className="relative">
  <SliceZone slices={articleData.slices} components={components} context={...} />
  <ArticleNavigation ... />
</article>
```

After:
```tsx
<ArticleHero data={articleData} locale={lang as SimpleLocale} />
<article className="relative">
  <WebflowRichText
    slug={articleData.webflow_slug as string}
    locale={lang as SimpleLocale}
    textColor={mainColor}
    backgroundColor={backgroundColor}
  />
</article>
```

### 4. `app/globals.css` — MODIFY
Add a dedicated CSS block for Webflow richtext rendering. Keep it clearly separated from other styles. Use NatGeo design tokens for typography where appropriate.

```css
/* ─── Webflow richtext ───────────────────────────────────────────── */
.webflow-richtext {
  max-width: 720px;
  margin: 0 auto;
  padding: 4rem 1.5rem 8rem;
  font-family: var(--font-averia-serif-libre);
  line-height: 1.75;
}

.webflow-richtext h1 { font-family: var(--font-bamba-bold); font-size: clamp(2rem, 4vw, 3rem); font-weight: 700; margin: 2rem 0 1rem; line-height: 1.15; }
.webflow-richtext h2 { font-family: var(--font-bamba-bold); font-size: clamp(1.5rem, 3vw, 2.25rem); font-weight: 600; margin: 1.75rem 0 0.75rem; line-height: 1.2; }
.webflow-richtext h3 { font-family: var(--font-bamba-bold); font-size: clamp(1.25rem, 2.5vw, 1.75rem); font-weight: 600; margin: 1.5rem 0 0.5rem; }
.webflow-richtext p  { margin: 0.875rem 0; font-size: clamp(1rem, 1.5vw, 1.2rem); line-height: 1.8; }
.webflow-richtext p:empty,
.webflow-richtext p:has(> span:only-child:empty) { display: none; }

.webflow-richtext a  { text-decoration: underline; opacity: 0.85; }
.webflow-richtext a:hover { opacity: 1; }

.webflow-richtext ul { list-style: disc; padding-left: 1.5rem; margin: 1rem 0; }
.webflow-richtext ol { list-style: decimal; padding-left: 1.5rem; margin: 1rem 0; }
.webflow-richtext li { margin: 0.5rem 0; line-height: 1.7; }

.webflow-richtext strong { font-weight: 700; }
.webflow-richtext em     { font-style: italic; }

.webflow-richtext figure { margin: 2rem 0; }
.webflow-richtext figure.w-richtext-align-center { display: flex; justify-content: center; }
.webflow-richtext figure.w-richtext-align-right  { display: flex; justify-content: flex-end; }
.webflow-richtext figure > div { width: 100%; }

.webflow-richtext .w-richtext-figure-type-image img {
  max-width: 100%;
  height: auto;
  border-radius: 0.375rem;
  display: block;
}

.webflow-richtext .w-richtext-figure-type-video > div {
  position: relative;
  width: 100%;
  padding-bottom: 56.25%; /* 16:9 */
  height: 0;
}
.webflow-richtext .w-richtext-figure-type-video iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
}

.webflow-richtext iframe {
  max-width: 100%;
  border: none;
}

.webflow-richtext--empty {
  opacity: 0.5;
  font-style: italic;
  text-align: center;
  padding: 6rem 2rem;
}
/* ─────────────────────────────────────────────────────────────────── */
```

### 5. `next.config.ts` — MODIFY
Allow Webflow-hosted images (served from `cdn.prod.website-files.com`):

```ts
images: {
  remotePatterns: [
    // existing patterns ...
    {
      protocol: "https",
      hostname: "cdn.prod.website-files.com",
    },
  ],
},
```

### 6. Prismic `article_post` schema — ADD FIELD (with PG)
Add `webflow_slug` Text field to the `article_post` custom type via Slice Machine UI (`npm run slicemachine`).

Do NOT edit `customtypes/article_post/index.json` directly — Prismic regenerates this.

After PG deploys the field, the generated type in `prismicio-types.d.ts` will expose `data.webflow_slug` as `string | null`.

---

## What NOT to touch

- `components/RichText/index.tsx` — leave as-is, used by other slices
- `animations/SmoothScrolling.tsx` — do not modify
- `Map3DClient.tsx` — do not touch
- Any other slice components — they are not rendered on article pages after this change, but do not delete them

---

## Environment variables

Add to `.env.local`:
```
WEBFLOW_API_TOKEN=<token from Webflow dashboard>
WEBFLOW_COLLECTION_ID=<collection ID, e.g. 69b329d294e3d379eafb42f8>
```

Add the same to Vercel project environment variables.

---

## Done looks like

- [ ] `lib/webflow.ts` exists with `getWebflowArticleBySlug(slug)` function
- [ ] `WEBFLOW_API_TOKEN` and `WEBFLOW_COLLECTION_ID` are in environment variables
- [ ] Article pages show only `ArticleHero` + Webflow rich text body — no Prismic slices below the hero
- [ ] When `webflow_slug` has a valid Webflow match, the article body renders the Webflow HTML
- [ ] When Webflow fetch fails or `webflow_slug` is missing, a "Content coming soon." message renders instead
- [ ] All `w-richtext-*` CSS classes are styled: images, videos (responsive 16:9), iframes, alignment variants
- [ ] Images from `cdn.prod.website-files.com` load via Next.js (allowed in `next.config.ts`)
- [ ] Spanish locale shows English content with `// TODO` comment marking the `sp` field for later
- [ ] No TypeScript errors
- [ ] Article page background color and text color from Prismic still apply correctly to the rich text section
- [ ] `tests/e2e/landing-page.spec.ts` still passes (does not test article body, but verify it doesn't crash)
