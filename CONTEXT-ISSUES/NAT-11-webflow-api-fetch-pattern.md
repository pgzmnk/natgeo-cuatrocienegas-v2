# NAT-11 — Webflow API Fetch Pattern

> Context file for implementing the Webflow CMS fetch integration.
> Written against the Webflow Data API v2 (2026-03).
> The demo repo at `demo_agentic_workflows/demo_webflowcloud` is local — reference it directly when implementing to confirm exact field names and any nuances not captured here.

---

## Goal

Fetch article body rich text from Webflow CMS at render time and render it as HTML inside the article page. Webflow is rendering-only — not the source of truth for anything except the rich text body.

---

## Decisions (answered)

| Question | Answer |
|---|---|
| Locale | English only for now (`en`) |
| Prismic changes | None — `webflow_slug` field already exists in `article_post` |
| Lookup key | Prismic article `webflow_slug` field → Webflow item `slug` (direct mapping) |
| Rendering | Direct passthrough — Webflow HTML renders in place of (or alongside) Prismic SliceZone |
| HTML sanitization | Trust the content — render as-is via `dangerouslySetInnerHTML` |
| Demo repo | Local at `demo_agentic_workflows/demo_webflowcloud` — check when implementing |

---

## Webflow Data API v2 — Fetch Pattern

### Endpoint

```
GET https://api.webflow.com/v2/collections/{collectionId}/items/live
```

`/live` returns only published items. Always use this in production.

### Authentication

Bearer token via `Authorization` header. Store as env var — never hardcode.

```
Authorization: Bearer ${WEBFLOW_API_TOKEN}
```

### Fetch by slug

```
GET https://api.webflow.com/v2/collections/{collectionId}/items/live?slug={slug}
```

`slug` is the Webflow item's built-in slug field. The value in Prismic's `webflow_slug` maps directly to this.

### Response shape

```json
{
  "items": [
    {
      "id": "64b3e1a2c9f4ab0012345678",
      "fieldData": {
        "name": "Cuatro Ciénegas",
        "slug": "cuatro-cinegas",
        "richtext": "<p>Article body HTML...</p>"
      }
    }
  ],
  "pagination": {
    "limit": 100,
    "offset": 0,
    "total": 1
  }
}
```

> **Confirm the exact `fieldData` key name** (`richtext`? `body`? `content`?) by checking the demo repo when implementing.

---

## Fetch utility

```typescript
// lib/webflow.ts

const WEBFLOW_API_TOKEN = process.env.WEBFLOW_API_TOKEN!;
const WEBFLOW_COLLECTION_ID = process.env.WEBFLOW_COLLECTION_ID!;

export async function fetchWebflowArticle(slug: string): Promise<string | null> {
  const url = `https://api.webflow.com/v2/collections/${WEBFLOW_COLLECTION_ID}/items/live?slug=${encodeURIComponent(slug)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${WEBFLOW_API_TOKEN}`,
      "accept-version": "1.0.0",
    },
    next: { revalidate: 3600 },
  });

  if (!res.ok) return null;

  const data = await res.json();
  const item = data.items?.[0];
  if (!item) return null;

  return item.fieldData?.richtext ?? null; // confirm field key from demo repo
}
```

---

## Usage in the article page

```typescript
// app/[lang]/[[...slug]]/page.tsx (article_post branch)

const webflowHtml = article.data.webflow_slug
  ? await fetchWebflowArticle(article.data.webflow_slug)
  : null;
```

Render:

```tsx
{webflowHtml && (
  <div dangerouslySetInnerHTML={{ __html: webflowHtml }} />
)}
```

When `webflow_slug` is absent or the fetch returns null, fall through to normal Prismic `<SliceZone>` rendering. Log a server-side warning but show nothing to the user.

---

## Environment variables required

```
WEBFLOW_API_TOKEN=      # Site API token (v2, CMS:read scope)
WEBFLOW_COLLECTION_ID=  # Webflow collection ID for article body (en)
```

---

## What NOT to do

- Do not replicate Webflow's full CMS structure in Prismic
- Do not use Webflow for metadata, SEO, images, or anything beyond the rich text body
- Do not modify `customtypes/article_post/index.json` — `webflow_slug` is already there
- Do not add the `webflow-api` npm SDK — raw fetch is sufficient
- Do not sanitize the HTML — trust the content from Webflow
