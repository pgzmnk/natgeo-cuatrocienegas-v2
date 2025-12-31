"use client";

import { FC } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import RichText from "@/components/RichText";
import type { TextAlignment } from "@/config/typography";

export type ArticleHeaderBlockProps = SliceComponentProps<Content.ArticleHeaderBlockSlice>;

const ArticleHeaderBlock: FC<ArticleHeaderBlockProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || "#1e1e1e";
  const textColor = slice.primary.text_color || mainColor;
  const textAlignment = (slice.primary.text_alignment || "left") as TextAlignment;

  const hasContent = slice.primary.content && (slice.primary.content as unknown[]).length > 0;

  if (!hasContent) return null;

  return (
    <section
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="w-full py-12 px-4 sm:px-6 md:px-8 lg:px-12"
    >
      <div className="mx-auto max-w-5xl">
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
          }}
        />
      </div>
    </section>
  );
};

export default ArticleHeaderBlock;
