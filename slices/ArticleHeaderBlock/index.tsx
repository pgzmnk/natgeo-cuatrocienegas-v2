'use client';

import { FC } from "react";
import { Content, asText, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { getResponsiveTextSize, type TextSize } from "@/utils/textSizes";
import { type TextAlignment } from "@/config/typography";
import MemoizedAnimatedSubs from "@/animations/AnimatedSubs";

/**
 * Props for `ArticleHeaderBlock`.
 */
export type ArticleHeaderBlockProps =
  SliceComponentProps<Content.ArticleHeaderBlockSlice>;

/**
 * Component for "ArticleHeaderBlock" Slices.
 */
const ArticleHeaderBlock: FC<ArticleHeaderBlockProps> = ({ slice, context }) => {
  const { headers } = slice.primary;
  const mainColor = (context as { mainColor?: string })?.mainColor || '#000000';

  if (!headers || headers.length === 0) {
    return null;
  }

  return (
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full py-8 md:py-12 lg:py-[15vh] h-fit">
      <div className="mx-auto px-4 lg:px-12 xl:px-16 max-w-[1400px]">
        {headers.map((headerItem, index) => {
          // Handle both KeyTextField (string) and RichTextField
          const headerText = typeof headerItem.header === 'string'
            ? headerItem.header
            : isFilled.richText(headerItem.header)
              ? asText(headerItem.header)
              : '';

          if (!headerText) return null;

          const alignment = (headerItem.alignment?.toLowerCase() || 'center') as TextAlignment;
          const direction = alignment as 'left' | 'right' | 'center';
          const textColor = headerItem.text_color || mainColor;
          const fontFamily = headerItem.font_family || 'font-inter';
          const textSize = headerItem.text_size || '5xl';
          const responsiveFontSize = getResponsiveTextSize(textSize as TextSize);

          return (
            <div key={index} className="first:mb-[5vh] w-full">
              <MemoizedAnimatedSubs
                phrase={headerText}
                as="h2"
                className={`${fontFamily} tracking-tight font-semibold`}
                style={{ color: textColor, fontSize: responsiveFontSize }}
                direction={direction}
                once={true}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ArticleHeaderBlock;
