# CONTEXT-NAT-30 — SEO: Social Share Preview Cards

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-30 only. Do not touch anything outside this scope.

---

## What to build

Generate proper Open Graph / Twitter social share preview images for every route so that links shared on social media (X, LinkedIn, WhatsApp, iMessage, Slack, etc.) show a rich card instead of a blank preview.

---

## Current state

### Layout-level fallback (`app/[lang]/layout.tsx`)

`generateMetadata` returns a static OG image:

```ts
openGraph: {
    images: [{ url: "/og-cover.webp", width: 1200, height: 630 }],
},
twitter: {
    images: ["/og-cover.jpg"],
},
```

Neither `/og-cover.webp` nor `/og-cover.jpg` exist in `public/`. Links to the home page currently have a broken OG image.

### Page-level (`app/[lang]/[[...slug]]/page.tsx`)

`generateMetadata` reads `pageData.meta_image` from Prismic and passes the raw Prismic imgix URL:

```ts
openGraph: {
    images: pageData.meta_image ? [{
        url: asImageSrc(pageData.meta_image) ?? "",
        width: 1200,
        height: 630,
    }] : [],
},
```

Gaps:
- If an editor has not uploaded `meta_image` in Prismic, the OG image array is empty (`[]`) — no card renders.
- The Prismic imgix URL is used as-is without dimension enforcement (no `w=1200&h=630&fit=crop` params).
- The map route (`docType === PrismicDocumentType.MAP`) returns no OG image at all.

---

## Architecture

### Next.js dynamic OG image generation

Next.js 14 supports `opengraph-image.tsx` route segment files that use `ImageResponse` (`next/og`) to generate an image at request time. Place a file next to `page.tsx` in a route segment; Next.js automatically serves it at `<route>/opengraph-image` and wires the `<meta property="og:image">` tag.

Docs reference: [Next.js Metadata Files — opengraph-image](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image)

### Fonts / branding

The site uses `font-bamba-bold` (custom), `Inter`, `Poppins`, and `Averia Serif Libre`. For `ImageResponse`, fonts must be loaded as `ArrayBuffer` — load them from `public/fonts/` using `fs.readFile` (Node.js only, not edge runtime). Alternatively, use a Google Fonts URL fetch for `Inter` (already used by the site).

Use the NatGeo yellow-green brand color `#F5E642` (or derive from Tailwind config) as an accent.

### Prismic image sizing

Use `asImageSrc(field, { w: 1200, h: 630, fit: 'crop', auto: ['compress', 'format'] })` from `@prismicio/client` to get a correctly-sized Prismic imgix URL. Do not use the raw `field.url`.

---

## Files to create / modify

### 1. Add a static fallback OG image to `public/`

Create or source a `1200×630` branded image and save it to:
- `public/og-cover.jpg` (JPEG, ≤200 KB)

Update references in `app/[lang]/layout.tsx`:

```ts
twitter: {
    images: ["/og-cover.jpg"],  // already correct, just needs the file
},
openGraph: {
    images: [{ url: "/og-cover.jpg", width: 1200, height: 630, alt: "Cuatro Ciénegas" }],
},
```

Remove the `.webp` reference — use a single `.jpg` for both OG and Twitter.

### 2. `app/[lang]/[[...slug]]/opengraph-image.tsx` — dynamic article OG card

Create this file to handle article routes. Use `ImageResponse`.

```tsx
import { ImageResponse } from 'next/og';
import { createClient } from '@/prismicio';
import { getFullLocale, SimpleLocale } from '@/i18n';
import { getDocumentType, PrismicDocumentType } from '@/lib/documentType';
import { asImageSrc, asText } from '@prismicio/client';
import { fetchDocument } from '@/lib/fetchDocument';  // or equivalent

export const runtime = 'nodejs';  // needed for fs font loading
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

type Props = { params: Promise<{ lang: string; slug?: string[] }> };

export default async function Image({ params }: Props) {
    const { lang, slug = [] } = await params;
    const { docType, uid } = getDocumentType(slug, lang as SimpleLocale);

    let title = 'Cuatro Ciénegas';
    let imageUrl: string | null = null;

    try {
        const page = await fetchDocument(docType, uid, getFullLocale(lang as SimpleLocale));
        const data = page.data as { meta_title?: string; meta_image?: object; article_title?: unknown; article_main_image?: object };

        title = data.meta_title || (data.article_title ? asText(data.article_title as Parameters<typeof asText>[0]) : '') || 'Cuatro Ciénegas';

        // Prefer meta_image, fall back to article_main_image
        const imgField = data.meta_image || data.article_main_image;
        if (imgField) {
            imageUrl = asImageSrc(imgField as Parameters<typeof asImageSrc>[0], {
                w: 1200,
                h: 630,
                fit: 'crop',
                auto: ['compress', 'format'],
            });
        }
    } catch {
        // fallback to defaults
    }

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    position: 'relative',
                    backgroundColor: '#0a1628',
                    fontFamily: 'Inter, sans-serif',
                }}
            >
                {/* Background image */}
                {imageUrl && (
                    <img
                        src={imageUrl}
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6 }}
                        alt=""
                    />
                )}
                {/* Gradient overlay */}
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 60%, transparent 100%)',
                    }}
                />
                {/* Text */}
                <div
                    style={{
                        position: 'absolute',
                        bottom: 60,
                        left: 60,
                        right: 60,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                    }}
                >
                    <div style={{ color: '#F5E642', fontSize: 18, letterSpacing: 3, textTransform: 'uppercase' }}>
                        Cuatro Ciénegas
                    </div>
                    <div style={{ color: '#ffffff', fontSize: 56, fontWeight: 700, lineHeight: 1.1 }}>
                        {title}
                    </div>
                </div>
            </div>
        ),
        { ...size },
    );
}
```

### 3. Fix the map page OG image

In `app/[lang]/[[...slug]]/page.tsx`, inside the `docType === PrismicDocumentType.MAP` branch of `generateMetadata`, add OG and Twitter image metadata:

```ts
return {
    title: page.data.meta_title || 'Map - Cuatro Ciénegas',
    description: page.data.meta_description || 'Explore Cuatro Ciénegas',
    metadataBase: new URL(baseUrl),
    alternates: { ... },
    openGraph: {
        title: page.data.meta_title || 'Map - Cuatro Ciénegas',
        description: page.data.meta_description || 'Explore Cuatro Ciénegas',
        url: currentUrl,
        siteName: 'Cuatro Ciénegas',
        type: 'website',
        images: page.data.meta_image ? [{
            url: asImageSrc(page.data.meta_image, { w: 1200, h: 630, fit: 'crop', auto: ['compress', 'format'] }) ?? '',
            width: 1200,
            height: 630,
            alt: page.data.meta_title || 'Cuatro Ciénegas Map',
        }] : [{ url: '/og-cover.jpg', width: 1200, height: 630 }],
    },
    twitter: {
        card: 'summary_large_image',
        title: page.data.meta_title || 'Map - Cuatro Ciénegas',
        description: page.data.meta_description || 'Explore Cuatro Ciénegas',
        images: page.data.meta_image
            ? [asImageSrc(page.data.meta_image, { w: 1200, h: 630, fit: 'crop' }) ?? '/og-cover.jpg']
            : ['/og-cover.jpg'],
    },
};
```

### 4. Fix `meta_image` sizing in existing article/page metadata

In `app/[lang]/[[...slug]]/page.tsx`, inside the main `generateMetadata` return, replace raw `asImageSrc(pageData.meta_image)` with a sized call:

Before:
```ts
images: pageData.meta_image ? [{
    url: asImageSrc(pageData.meta_image) ?? "",
    width: 1200,
    height: 630,
}] : [],
```

After:
```ts
images: pageData.meta_image ? [{
    url: asImageSrc(pageData.meta_image, { w: 1200, h: 630, fit: 'crop', auto: ['compress', 'format'] }) ?? '',
    width: 1200,
    height: 630,
    alt: pageData.meta_title || 'Cuatro Ciénegas',
}] : [{ url: '/og-cover.jpg', width: 1200, height: 630, alt: 'Cuatro Ciénegas' }],
```

Also apply the same fix to the `twitter.images` array in the same block.

---

## What NOT to touch

- `customtypes/` — do not modify Prismic schemas
- `animations/SmoothScrolling.tsx` — do not modify
- `Map3DClient.tsx` — do not touch
- `app/[lang]/layout.tsx` OG metadata structure — only fix the missing static image file and the `.webp` → `.jpg` reference

---

## Done looks like

- [ ] Sharing `https://cuatrocienegas.com/en` on X/LinkedIn shows a NatGeo-branded card with `og-cover.jpg` as background
- [ ] Sharing any article URL (e.g. `/en/articles/poza-churince`) shows a card with the article hero image and article title
- [ ] Sharing `/en/map` shows a card (either static fallback or `map2.meta_image` if set)
- [ ] `opengraph-image.tsx` route renders without errors (`/en/articles/poza-churince/opengraph-image` returns a 1200×630 JPEG)
- [ ] `asImageSrc` is called with `{ w: 1200, h: 630, fit: 'crop' }` params everywhere OG images reference Prismic fields
- [ ] No TypeScript errors (`npx tsc --noEmit` clean)
- [ ] No console errors in dev
