# NAT-11 — Webflow API Fetch Pattern

> Context file for implementing the Webflow CMS fetch integration.
> Written against the Webflow Data API v2 (2026-03).
> **TODO:** Reconcile with the demo repo at `demo_agentic_workflows/demo_webflowcloud` once accessible — that implementation should be considered authoritative over this file.

---

## Goal

Fetch article body rich text from Webflow CMS at render time and render it as HTML inside the article page. Webflow is rendering-only — it is not the source of truth for anything except the `richtext` field.

---

## Webflow Data API v2 — Fetch Pattern

### Endpoint

```
GET https://api.webflow.com/v2/collections/{collectionId}/items/live
```

`/live` returns only published items (not drafts). Use this in production.

### Authentication

Bearer token via `Authorization` header. Store as env var — never hardcode.

```
Authorization: Bearer ${WEBFLOW_API_TOKEN}
```

### Fetch by slug (filter)

Webflow v2 supports server-side filtering by field value:

```
GET https://api.webflow.com/v2/collections/{collectionId}/items/live?slug={slug}
```

Note: `slug` here refers to the Webflow item's built-in `slug` field (auto-generated from `name`). If the CMS uses a custom field as the lookup key, use the field's slug as the query param name instead.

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

The `richtext` field (name TBC — see open questions) contains raw HTML served by Webflow.

### Fetch utility (draft pattern)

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
    next: { revalidate: 3600 }, // Next.js ISR — revalidate hourly (adjust to taste)
  });

  if (!res.ok) return null;

  const data = await res.json();
  const item = data.items?.[0];
  if (!item) return null;

  return item.fieldData?.richtext ?? null;
}
```

### Usage in the article page

```typescript
// app/[lang]/[[...slug]]/page.tsx (article_post branch)

const webflowHtml = article.data.webflow_slug
  ? await fetchWebflowArticle(article.data.webflow_slug)
  : null;
```

---

## Prismic side

The `article_post` custom type needs a new **optional** `Text` field:

| Field key      | Type | Label          |
|----------------|------|----------------|
| `webflow_slug` | Text | Webflow Slug   |

**This requires PG to add the field via Slice Machine and redeploy.** Do not modify `customtypes/article_post/index.json` directly — see CONTEXT.md constraint.

---

## Fallback behaviour

When `webflow_slug` is absent or the fetch returns null:
- Fall through to normal Prismic `<SliceZone>` rendering
- No error shown to user
- Log a warning server-side

---

## Environment variables required

```
WEBFLOW_API_TOKEN=      # Site API token (or OAuth token with CMS:read scope)
WEBFLOW_COLLECTION_ID=  # Webflow collection ID for article body content
```

---

## Open questions (see below)

See the "Clarifying questions" section at the end of this file — answers from PG needed before implementation starts.

---

## What NOT to do

- Do not replicate Webflow's full CMS structure in Prismic
- Do not use Webflow for metadata, SEO, images, or anything beyond `richtext`
- Do not use the `webflow-api` npm SDK unless PG confirms it — raw fetch keeps the dep footprint minimal
- Do not render Webflow HTML without sanitization (see open question on sanitization policy)

---

## Clarifying questions for PG

> Blocking before implementation. Answers should be filled in here and the open-questions section removed.

1. **Demo repo access** — The demo at `demo_agentic_workflows/demo_webflowcloud` was not accessible in this environment. Is it on GitHub (public or private)? The implementation there should be canonical — can you share a link or paste the relevant fetch code?

2. **Webflow `richtext` field name** — What is the exact `fieldData` key for the article body in the Webflow collection? (`richtext`? `body`? `content`?)

3. **Lookup key** — Is the Webflow item looked up by its built-in `slug`, or by a custom field that maps to the Prismic UID? What's the exact value stored in `webflow_slug` — the Prismic UID, a custom string, or the Webflow item slug?

4. **i18n / multiple collections** — Are Spanish and English articles in separate Webflow collections (two `COLLECTION_ID`s), or one collection with a locale field?

5. **`webflow_slug` Prismic field** — Has this field been added to Slice Machine yet, or does that need to happen as part of this issue? Who redeploys?

6. **HTML sanitization** — Webflow serves raw HTML. Do we render it with `dangerouslySetInnerHTML` as-is, or sanitize first (e.g. DOMPurify on the server)? Any Webflow-specific CSS classes we need to strip or remap to our Tailwind tokens?

7. **Rendering location** — Where does the Webflow HTML slot in on the article page? Options:
   - Replaces the Prismic `<SliceZone>` entirely once `webflow_slug` is set
   - Prepended/appended to the existing `<SliceZone>`
   - Rendered as a specific new slice (`WebflowBody`)

8. **Caching / revalidation** — ISR with a TTL (e.g. 1 hour), or on-demand via a Webflow webhook hitting `/api/revalidate`? The site already has a Prismic revalidation webhook pattern — should Webflow follow the same?

9. **Error handling** — If the Webflow fetch fails at render time (network error, 429, etc.), is silent fallback to Prismic slices correct, or should we surface a visible error?

10. **API token scope** — Is the token a Site API Token (v2) or an OAuth token? Any rate limit concerns at current article volume?
