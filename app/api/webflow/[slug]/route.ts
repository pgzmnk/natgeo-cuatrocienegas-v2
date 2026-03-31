import { NextRequest, NextResponse } from "next/server";
import {
  applyLightroomBlackThemeParams,
  getWebflowArticleBySlug,
  getLightboxCandidate,
  probeIframeUrl,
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

    const html = locale === "es" ? (article.fieldData.es ?? article.fieldData.richtext) : article.fieldData.richtext;
    const lightboxCandidate = getLightboxCandidate(article.fieldData as Record<string, unknown> | undefined);
    const themedLightboxUrl = applyLightroomBlackThemeParams(lightboxCandidate);
    const lightboxUrl = await probeIframeUrl(themedLightboxUrl) ? themedLightboxUrl : null;

    return NextResponse.json(
      {
        html: html ?? null,
        lightboxUrl,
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
