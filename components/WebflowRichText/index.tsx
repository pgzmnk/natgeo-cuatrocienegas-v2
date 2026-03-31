import {
  applyLightroomBlackThemeParams,
  getVideoCandidate,
  getWebflowArticleBySlug,
  getLightboxCandidate,
  normalizeVideoEmbedUrl,
  probeIframeUrl,
} from "@/lib/webflow";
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
    // Webflow fetch failed — fall through to empty state
  }

  const html = locale === "es"
    ? (article?.fieldData.es ?? article?.fieldData.richtext)
    : article?.fieldData.richtext;
  const lightboxCandidate = getLightboxCandidate(article?.fieldData as Record<string, unknown> | undefined);
  const lightboxUrl = applyLightroomBlackThemeParams(lightboxCandidate);
  const canRenderLightbox = await probeIframeUrl(lightboxUrl);
  const videoCandidate = getVideoCandidate(article?.fieldData as Record<string, unknown> | undefined);
  const videoUrl = normalizeVideoEmbedUrl(videoCandidate, locale);
  const canRenderVideo = await probeIframeUrl(videoUrl);
  const hasRichText = Boolean(html);

  return (
    <>
      {hasRichText ? (
        <div
          className="webflow-richtext"
          style={{ color: textColor, backgroundColor }}
          dangerouslySetInnerHTML={{ __html: html ?? "" }}
        />
      ) : canRenderVideo && videoUrl ? null : (
        <div
          className="webflow-richtext webflow-richtext--empty"
          style={{ color: textColor }}
        >
          <p>Content coming soon.</p>
        </div>
      )}
      {canRenderLightbox && lightboxUrl ? (
        <section className="webflow-lightbox webflow-lightbox--divider">
          <p className="webflow-lightbox__title">Photo Gallery</p>
          <iframe
            className="webflow-lightbox__frame"
            src={lightboxUrl}
            title="Article photo gallery"
            loading="lazy"
            allowFullScreen
          />
        </section>
      ) : null}
      {canRenderVideo && videoUrl ? (
        <section className="webflow-lightbox webflow-lightbox--divider">
          <p className="webflow-lightbox__title">Video</p>
          <iframe
            className="webflow-lightbox__frame"
            src={videoUrl}
            title="Article video"
            loading="lazy"
            allowFullScreen
          />
        </section>
      ) : null}
    </>
  );
}
