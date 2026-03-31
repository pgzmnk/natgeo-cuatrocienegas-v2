const COLLECTION_ID = process.env.WEBFLOW_COLLECTION_ID!;
const BASE = "https://api.webflow.com/v2";

export interface WebflowArticle {
  id: string;
  lastPublished: string;
  fieldData: {
    name: string;
    slug: string;
    richtext?: string;
    es?: string;
    url_lightbox?: string;
    URL_Lightroom?: string;
    URLLightroom?: string;
    "url-lightroom"?: string;
    urlLightbox?: string;
    urlLightroom?: string;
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

export function getLightboxCandidate(fieldData: Record<string, unknown> | undefined): string | null {
  if (!fieldData) return null;

  const candidates = [
    fieldData["url-lightroom"],
    fieldData.URLLightroom,
    fieldData.url_lightbox,
    fieldData.URL_Lightroom,
    fieldData.urlLightbox,
    fieldData.urlLightroom,
    fieldData.URL_Lightbox,
  ];

  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

export function applyLightroomBlackThemeParams(url: string | null | undefined): string | null {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "lightroom.adobe.com") return url;

    parsed.searchParams.set("background_color", "#000000");
    parsed.searchParams.set("color", "#D0C8B4");
    return parsed.toString();
  } catch {
    return url;
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isTrustedLightroomEmbed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "lightroom.adobe.com" &&
      parsed.pathname.startsWith("/embed/")
    );
  } catch {
    return false;
  }
}

export async function probeIframeUrl(url: string | null | undefined): Promise<boolean> {
  if (!url || !isHttpUrl(url)) return false;

  try {
    const headResponse = await fetch(url, {
      method: "HEAD",
      cache: "no-store",
    });
    if (headResponse.ok) return true;
  } catch {
    // Some providers reject HEAD but still allow GET.
  }

  try {
    const getResponse = await fetch(url, {
      method: "GET",
      cache: "no-store",
    });
    return getResponse.ok;
  } catch {
    // Keep known trusted embed providers renderable when probing is blocked.
    return isTrustedLightroomEmbed(url);
  }
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function injectLightboxAfterFirstHeader(html: string, url: string): string {
  if (!html || !url) return html;

  const safeUrl = escapeHtmlAttribute(url);
  const iframeHtml =
    `<section class="webflow-lightbox">` +
    `<iframe class="webflow-lightbox__frame" src="${safeUrl}" title="Article field notes" loading="lazy" allowfullscreen></iframe>` +
    `</section>`;

  const firstHeader = /<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/i;
  if (firstHeader.test(html)) {
    return html.replace(firstHeader, (header) => `${header}${iframeHtml}`);
  }

  return `${iframeHtml}${html}`;
}
