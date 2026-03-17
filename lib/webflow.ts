const COLLECTION_ID = process.env.WEBFLOW_COLLECTION!;
const BASE = process.env.WEBFLOW_BASE ?? "https://api.webflow.com/v2";

interface WebflowArticle {
  id: string;
  lastPublished: string;
  fieldData: {
    name: string;
    slug: string;
    richtext?: string;
    es?: string;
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
