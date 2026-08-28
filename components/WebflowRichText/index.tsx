import {
  applyLightroomBlackThemeParams,
  getVideoCandidate,
  getWebflowArticleBySlug,
  getLightboxCandidate,
  normalizeVideoEmbedUrl,
  probeIframeUrl,
  localizeEmbeddedVideos,
} from "@/lib/webflow";
import type { SimpleLocale } from "@/i18n";
import { Suspense } from "react";
import WebflowRichTextClient from "./WebflowRichTextClient";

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

  const rawHtml = locale === "es"
    ? (article?.fieldData.es ?? article?.fieldData.richtext)
    : article?.fieldData.richtext;
  const html = localizeEmbeddedVideos(rawHtml, locale);
  const lightboxCandidate = getLightboxCandidate(article?.fieldData as Record<string, unknown> | undefined);
  const lightboxUrl = applyLightroomBlackThemeParams(lightboxCandidate);
  const canRenderLightbox = await probeIframeUrl(lightboxUrl);
  const videoCandidate = getVideoCandidate(article?.fieldData as Record<string, unknown> | undefined);
  const videoUrl = normalizeVideoEmbedUrl(videoCandidate, locale);
  const canRenderVideo = await probeIframeUrl(videoUrl);

  return (
    <Suspense fallback={<div className="webflow-richtext webflow-richtext--empty"><p>Loading story...</p></div>}>
      <WebflowRichTextClient
        html={html ?? null}
        lightboxUrl={canRenderLightbox ? lightboxUrl : null}
        videoUrl={canRenderVideo ? videoUrl : null}
        textColor={textColor}
        backgroundColor={backgroundColor}
      />
    </Suspense>
  );
}
