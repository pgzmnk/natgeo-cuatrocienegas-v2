"use client";

import { FC } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import RichText from "@/components/RichText";
import type { FontFamily, TextAlignment } from '@/config/typography';

export type ArticleGridBlockProps = SliceComponentProps<Content.ArticleGridBlockSlice>;

const ArticleGridBlock: FC<ArticleGridBlockProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#1e1e1e';

  const hasLeftContent = slice.primary.left_column_content && slice.primary.left_column_content.length > 0;
  const hasRightContent = slice.primary.right_column_content && slice.primary.right_column_content.length > 0;
  const hasBothColumns = hasLeftContent && hasRightContent;

  const textColor = slice.primary.text_color || mainColor;

  const leftAlignment = (slice.primary.left_column_text_alignment || 'left') as TextAlignment;
  const leftFontFamily = (slice.primary.left_column_font_family || 'switzer') as FontFamily;

  const rightAlignment = (slice.primary.right_column_text_alignment || 'left') as TextAlignment;
  const rightFontFamily = (slice.primary.right_column_font_family || 'switzer') as FontFamily;

  return (
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-12">
      <div className="max-w-5xl mx-auto">
        <div className={hasBothColumns ? "grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-12" : "w-full"}>
          {hasLeftContent && (
            <div className="w-full">
              <RichText
                field={slice.primary.left_column_content}
                config={{
                  textColor: textColor,
                  direction: 'left',
                  textAlign: leftAlignment,
                  animated: true,
                  headingFont: leftFontFamily,
                  bodyFont: 'inter',
                  responsive: true,
                  maxWidth: '100%'
                }}
              />
            </div>
          )}
          {hasRightContent && (
            <div className="w-full">
              <RichText
                field={slice.primary.right_column_content}
                config={{
                  textColor: textColor,
                  direction: 'left',
                  textAlign: rightAlignment,
                  animated: true,
                  headingFont: rightFontFamily,
                  bodyFont: 'inter',
                  responsive: true,
                  maxWidth: '100%'
                }}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ArticleGridBlock;
