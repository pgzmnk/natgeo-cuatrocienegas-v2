import { NextRequest, NextResponse } from "next/server";
import {
  applyLightroomBlackThemeParams,
  getVideoCandidate,
  getWebflowArticleBySlug,
  getLightboxCandidate,
  normalizeVideoEmbedUrl,
  localizeEmbeddedVideos,
} from "@/lib/webflow";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const locale = request.nextUrl.searchParams.get("locale") ?? "en";

  try {
    const article = await getWebflowArticleBySlug(slug);

    if (!article) {
      return NextResponse.json({ html: null }, { status: 404 });
    }

    const rawHtml = locale === "es" ? (article.fieldData.es ?? article.fieldData.richtext) : article.fieldData.richtext;
    const html = localizeEmbeddedVideos(rawHtml, locale === "es" ? "es" : "en");
    const lightboxCandidate = getLightboxCandidate(article.fieldData as Record<string, unknown> | undefined);
    const lightboxUrl = applyLightroomBlackThemeParams(lightboxCandidate);
    const videoCandidate = getVideoCandidate(article.fieldData as Record<string, unknown> | undefined);
    const videoUrl = normalizeVideoEmbedUrl(videoCandidate, locale === "es" ? "es" : "en");

    return NextResponse.json(
      {
        html: html ?? null,
        lightboxUrl,
        videoUrl,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch {
    return NextResponse.json({ html: null, error: "Fetch failed" }, { status: 500 });
  }
}
