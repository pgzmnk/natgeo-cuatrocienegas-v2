"use client";

import { FC } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import RichText from "@/components/RichText";
import type { TextAlignment } from "@/config/typography";

export type ArticleHeaderBlockProps = SliceComponentProps<Content.ArticleHeaderBlockSlice>;

const ArticleHeaderBlock: FC<ArticleHeaderBlockProps> = ({ slice, index, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || "#1e1e1e";
  const textColor = slice.primary.text_color || mainColor;
  const textAlignment = (slice.primary.text_alignment || "left") as TextAlignment;
  const sectionId = slice.primary.section_id || `section-${index}`;

  const hasContent = slice.primary.content && (slice.primary.content as unknown[]).length > 0;

  if (!hasContent) return null;

  return (
    <section
      id={sectionId}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
      className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="mx-auto max-w-[720px]">
        <RichText
          field={slice.primary.content}
          config={{
            textColor: textColor,
            direction: "left",
            textAlign: textAlignment,
            animated: true,
            headingFont: "switzer",
            bodyFont: "inter",
            responsive: true,
            maxWidth: "100%",
            headingMargins: true,
          }}
        />
      </div>
    </section>
  );
};

export default ArticleHeaderBlock;
