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
    URLVideo?: string;
    urlVideo?: string;
    url_video?: string;
    "url-video"?: string;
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

export function getVideoCandidate(fieldData: Record<string, unknown> | undefined): string | null {
  if (!fieldData) return null;
  const asNonEmptyString = (value: unknown): string | null => {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (
      value &&
      typeof value === "object" &&
      "url" in value &&
      typeof (value as { url?: unknown }).url === "string" &&
      (value as { url: string }).url.trim()
    ) {
      return (value as { url: string }).url.trim();
    }
    return null;
  };

  const candidates = [
    fieldData.URLVideo,
    fieldData.urlVideo,
    fieldData.urlvideo,
    fieldData.url_video,
    fieldData.URL_Video,
    fieldData["url-video"],
    fieldData.videoUrl,
    fieldData.video_url,
    fieldData["video-url"],
    fieldData.VideoURL,
    fieldData.video,
  ];

  for (const value of candidates) {
    const normalized = asNonEmptyString(value);
    if (normalized) return normalized;
  }

  // Fallback for CMS key drift: match any key that normalizes to urlvideo/videourl.
  for (const [rawKey, value] of Object.entries(fieldData)) {
    const url = asNonEmptyString(value);
    if (!url) continue;
    const normalizedKey = rawKey.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (
      normalizedKey === "urlvideo" ||
      normalizedKey === "videourl" ||
      normalizedKey.includes("urlvideo") ||
      normalizedKey.includes("videourl")
    ) {
      return url;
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

function parseYouTubeStart(value: string | null): string | null {
  if (!value) return null;
  if (/^\d+$/.test(value)) return value;

  const match = value.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (!match) return null;

  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const total = (hours * 60 * 60) + (minutes * 60) + seconds;
  return total > 0 ? String(total) : null;
}

function getYouTubeVideoId(parsed: URL): string | null {
  const hostname = parsed.hostname.replace(/^www\./, "").toLowerCase();

  if (hostname === "youtu.be") {
    const id = parsed.pathname.replace(/^\//, "").split("/")[0];
    return id || null;
  }

  if (hostname === "youtube.com" || hostname.endsWith(".youtube.com")) {
    if (parsed.pathname === "/watch") {
      return parsed.searchParams.get("v");
    }

    if (parsed.pathname.startsWith("/embed/")) {
      const id = parsed.pathname.replace("/embed/", "").split("/")[0];
      return id || null;
    }

    if (parsed.pathname.startsWith("/shorts/")) {
      const id = parsed.pathname.replace("/shorts/", "").split("/")[0];
      return id || null;
    }
  }

  return null;
}

function isYouTubeUrl(parsed: URL): boolean {
  const hostname = parsed.hostname.replace(/^www\./, "").toLowerCase();
  return hostname === "youtu.be" || hostname === "youtube.com" || hostname.endsWith(".youtube.com");
}

export function normalizeVideoEmbedUrl(
  url: string | null | undefined,
  locale: "en" | "es" = "en"
): string | null {
  if (!url || !isHttpUrl(url)) return null;

  try {
    const parsed = new URL(url);
    if (!isYouTubeUrl(parsed)) return parsed.toString();

    const videoId = getYouTubeVideoId(parsed);
    if (!videoId) return parsed.toString();

    const embedUrl = new URL(`https://www.youtube.com/embed/${videoId}`);
    const sourceParams = parsed.searchParams;
    const passthroughKeys = [
      "autoplay",
      "controls",
      "end",
      "loop",
      "modestbranding",
      "mute",
      "playlist",
      "rel",
      "si",
      "start",
    ];

    for (const key of passthroughKeys) {
      const value = sourceParams.get(key);
      if (value) embedUrl.searchParams.set(key, value);
    }

    const watchTime = parseYouTubeStart(sourceParams.get("t"));
    if (watchTime && !embedUrl.searchParams.get("start")) {
      embedUrl.searchParams.set("start", watchTime);
    }

    embedUrl.searchParams.set("hl", locale);
    embedUrl.searchParams.set("cc_lang_pref", locale);
    embedUrl.searchParams.set("cc_load_policy", "1");

    return embedUrl.toString();
  } catch {
    return null;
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

function decodeHtmlAttribute(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Webflow rich text embeds YouTube as a bare `<iframe src=".../embed/ID">` with
 * no query string at all, so captions stay off and the player follows the
 * viewer's YouTube account language rather than the article's.
 *
 * `normalizeVideoEmbedUrl` already builds a correctly parameterised embed URL
 * (hl / cc_lang_pref / cc_load_policy) for the standalone video field. This
 * routes the body's inline embeds through that same function so the two agree
 * instead of drifting.
 *
 * Applied where the body HTML is produced — the API route and the server
 * component — rather than in the renderers, because the drawer's renderer sets
 * `innerHTML` inside a `useEffect` in `components/map/**`, which is off limits.
 *
 * This only *selects* a caption track. A video with no track in `locale` falls
 * back to whatever exists; no URL parameter can generate one, and YouTube's
 * auto-translate is a player-menu feature that embeds cannot trigger.
 */
export function localizeEmbeddedVideos(
  html: string | null | undefined,
  locale: "en" | "es" = "en"
): string | null {
  if (!html) return html ?? null;

  return html.replace(/<iframe\b[^>]*>/gi, (tag) => {
    const srcMatch =
      tag.match(/\ssrc\s*=\s*"([^"]*)"/i) ?? tag.match(/\ssrc\s*=\s*'([^']*)'/i);
    if (!srcMatch) return tag;

    let rawSrc = decodeHtmlAttribute(srcMatch[1]).trim();
    if (rawSrc.startsWith("//")) rawSrc = `https:${rawSrc}`;
    if (!isHttpUrl(rawSrc)) return tag;

    let parsed: URL;
    try {
      parsed = new URL(rawSrc);
    } catch {
      return tag;
    }
    if (!isYouTubeUrl(parsed)) return tag;

    const normalized = normalizeVideoEmbedUrl(rawSrc, locale);
    if (!normalized) return tag;

    let out = tag.replace(srcMatch[0], ` src="${escapeHtmlAttribute(normalized)}"`);

    // Iframes need an accessible name and Webflow supplies none, so a screen
    // reader announces only "frame". Never overwrite an authored title.
    if (!/\stitle\s*=/i.test(out)) {
      const label = locale === "es" ? "Video de YouTube" : "YouTube video";
      out = out.replace(/<iframe\b/i, `<iframe title="${label}"`);
    }

    return out;
  });
}

export function injectLightboxAfterFirstHeader(html: string, url: string): string {
  if (!html || !url) return html;

  const safeUrl = escapeHtmlAttribute(url);
  const iframeHtml =
    `<section class="webflow-lightbox">` +
    `<iframe class="webflow-lightbox__frame" src="${safeUrl}" title="Article photo gallery" loading="lazy" allowfullscreen></iframe>` +
    `</section>`;

  const firstHeader = /<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/i;
  if (firstHeader.test(html)) {
    return html.replace(firstHeader, (header) => `${header}${iframeHtml}`);
  }

  return `${iframeHtml}${html}`;
}
