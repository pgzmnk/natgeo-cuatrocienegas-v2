import { getWebflowArticleBySlug } from "@/lib/webflow";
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

  const fullwidth = article?.fieldData?.fullwidth ?? false;

  if (!html) {
    return (
      <div
        className="webflow-richtext webflow-richtext--empty"
        style={{ color: textColor }}
      >
        <p>Content coming soon.</p>
      </div>
    );
  }

  return (
    <div
      className={`webflow-richtext${fullwidth ? ' webflow-richtext--fullwidth' : ''}`}
      style={{ color: textColor, backgroundColor }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
