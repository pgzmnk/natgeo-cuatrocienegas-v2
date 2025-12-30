'use client';

import { FC } from "react";
import { Content, asText, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { TYPOGRAPHY_SIZES } from "@/config/typography";
import { type TextAlignment } from "@/config/typography";
import MemoizedAnimatedSubs from "@/animations/AnimatedSubs";

export type ArticleHeaderBlockProps = SliceComponentProps<Content.ArticleHeaderBlockSlice>;

const FONT_MAP: Record<string, string> = {
  switzer: 'font-switzer',
  inter: 'font-inter',
  poppins: 'font-poppins',
  bamba: 'font-bamba-bold',
  averia: 'font-averia-serif-libre',
  boska: 'font-boska',
  // Legacy mappings for backwards compatibility
  'font-switzer': 'font-switzer',
  'font-inter': 'font-inter',
  'font-poppins': 'font-poppins',
  'font-bamba-bold': 'font-bamba-bold',
  'font-averia-serif-libre': 'font-averia-serif-libre',
  'font-boska': 'font-boska',
};

const SIZE_MAP: Record<string, keyof typeof TYPOGRAPHY_SIZES> = {
  'xs': 'small',
  'sm': 'small',
  'base': 'body',
  'lg': 'body',
  'xl': 'h6',
  '2xl': 'h5',
  '3xl': 'h4',
  '4xl': 'h3',
  '5xl': 'h2',
  '6xl': 'h1',
  '7xl': 'h1',
};

const ArticleHeaderBlock: FC<ArticleHeaderBlockProps> = ({ slice, context }) => {
  const { headers } = slice.primary;
  const mainColor = (context as { mainColor?: string })?.mainColor || '#000000';

  if (!headers || headers.length === 0) return null;

  return (
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full py-12 px-4 sm:px-6 md:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        {headers.map((headerItem, index) => {
          const headerText = typeof headerItem.header === 'string'
            ? headerItem.header
            : isFilled.richText(headerItem.header) ? asText(headerItem.header) : '';

          if (!headerText) return null;

          const alignment = (headerItem.alignment?.toLowerCase() || 'left') as TextAlignment;
          const textColor = headerItem.text_color || mainColor;
          const fontFamily = FONT_MAP[headerItem.font_family || 'switzer'] || 'font-switzer';
          const textSize = headerItem.text_size || '4xl';
          const sizeKey = SIZE_MAP[textSize] || 'h2';

          return (
            <div key={index} className={index === 0 && headers.length > 1 ? "mb-6 md:mb-8" : ""}>
              <MemoizedAnimatedSubs
                phrase={headerText}
                as="h2"
                className={`${fontFamily} font-semibold leading-tight`}
                style={{ color: textColor, fontSize: TYPOGRAPHY_SIZES[sizeKey] }}
                direction={alignment as 'left' | 'right' | 'center'}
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
