"use client";

import { FC } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import Image from "next/image";
import RichText from "@/components/RichText";
import type { TextAlignment } from '@/config/typography';

export type ArticleGridBlockProps = SliceComponentProps<Content.ArticleGridBlockSlice>;

const ArticleGridBlock: FC<ArticleGridBlockProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#1e1e1e';
  const textColor = slice.primary.text_color || mainColor;
  const isOneColumn = slice.variation === "oneColumn";

  // One Column variation - content + image layout
  if (isOneColumn) {
    const hasContent = "content" in slice.primary && slice.primary.content && (slice.primary.content as unknown[]).length > 0;
    const textAlignment = ("text_alignment" in slice.primary ? slice.primary.text_alignment : 'left') as TextAlignment;
    const hasImage = "image" in slice.primary && isFilled.image(slice.primary.image);
    const imageOnRight = "image_on_right" in slice.primary ? slice.primary.image_on_right : true;
    const imageDisplay = "image_display" in slice.primary ? (slice.primary.image_display || 'cover') : 'cover';

    const contentElement = hasContent && (
      <div className="w-full flex flex-col justify-end h-full">
        <RichText
          field={(slice.primary as { content: Content.ArticleGridBlockSliceOneColumnPrimary["content"] }).content}
          config={{
            textColor: textColor,
            direction: 'left',
            textAlign: textAlignment,
            animated: true,
            headingFont: 'switzer',
            bodyFont: 'inter',
            responsive: true,
            maxWidth: '100%'
          }}
        />
      </div>
    );

    const imageData = (slice.primary as { image: { url: string; alt?: string; dimensions?: { width: number; height: number } } }).image;
    const isCover = imageDisplay === 'cover';
    const imageElement = hasImage && (
      <div className={`relative w-full overflow-hidden ${isCover ? 'h-[40vh] sm:h-[50vh] md:h-[60vh] lg:h-[75vh]' : 'flex justify-center'}`}>
        <Image
          src={imageData.url}
          alt={imageData.alt || ""}
          {...(isCover ? { fill: true } : { width: imageData.dimensions?.width || 800, height: imageData.dimensions?.height || 600 })}
          className={isCover ? 'object-cover' : 'object-contain max-h-[500px] sm:max-h-[600px] md:max-h-[800px] lg:max-h-[1000px] w-auto h-auto'}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 50vw"
        />
      </div>
    );

    return (
      <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-12">
        <div className="max-w-5xl mx-auto">
          {hasImage ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-12 items-end">
              {imageOnRight ? (
                <>
                  {contentElement}
                  {imageElement}
                </>
              ) : (
                <>
                  {imageElement}
                  {contentElement}
                </>
              )}
            </div>
          ) : (
            <div className="w-full">
              {contentElement}
            </div>
          )}
        </div>
      </section>
    );
  }

  // Default two-column variation
  const hasLeftContent = slice.primary.left_column_content && slice.primary.left_column_content.length > 0;
  const hasRightContent = slice.primary.right_column_content && slice.primary.right_column_content.length > 0;
  const hasBothColumns = hasLeftContent && hasRightContent;

  const leftAlignment = (slice.primary.left_column_text_alignment || 'left') as TextAlignment;
  const rightAlignment = (slice.primary.right_column_text_alignment || 'left') as TextAlignment;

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
                  headingFont: 'switzer',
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
                  headingFont: 'switzer',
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
