"use client";

import { FC } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import Image from "next/image";
import RichText from "@/components/RichText";
import MediaRenderer from "@/components/MediaRenderer";
import { useLocale } from "@/utils/clientLocaleUtils";
import type { TextAlignment } from '@/config/typography';

export type ArticleGridBlockProps = SliceComponentProps<Content.ArticleGridBlockSlice>;

const isYouTubeUrl = (url: string | null | undefined): boolean => {
  if (!url) return false;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)/,
    /youtube\.com\/embed\//,
    /youtube\.com\/v\//
  ];
  return patterns.some(pattern => pattern.test(url));
};

const ArticleGridBlock: FC<ArticleGridBlockProps> = ({ slice, index, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#1e1e1e';
  const textColor = slice.primary.text_color || mainColor;
  const isOneColumn = slice.variation === "oneColumn";
  const sectionId = slice.primary.section_id || `section-${index}`;
  const { locale } = useLocale();

  if (isOneColumn) {
    const hasContent = "content" in slice.primary && slice.primary.content && (slice.primary.content as unknown[]).length > 0;
    const textAlignment = ("text_alignment" in slice.primary ? slice.primary.text_alignment : 'left') as TextAlignment;
    const hasImage = "image" in slice.primary && isFilled.image(slice.primary.image);
    const videoUrl = ("video_url" in slice.primary ? slice.primary.video_url : null) as string | null | undefined;
    const hasVideo = !hasImage && videoUrl && isYouTubeUrl(videoUrl);
    const imageOnRight = "image_on_right" in slice.primary ? slice.primary.image_on_right : true;
    const imageDisplay = "image_display" in slice.primary ? (slice.primary.image_display || 'cover') : 'cover';

    const contentElement = hasContent && (
      <div className="w-full flex flex-col">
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
    const imageWidth = imageData.dimensions?.width || 800;
    const imageHeight = imageData.dimensions?.height || 600;
    const aspectRatio = imageWidth / imageHeight;
    
    const imageElement = hasImage && (
      <div className={`relative w-full overflow-hidden ${isCover ? '' : 'flex justify-center'}`} style={isCover ? { aspectRatio: aspectRatio.toString() } : {}}>
        <Image
          src={imageData.url}
          alt={imageData.alt || ""}
          {...(isCover ? { fill: true } : { width: imageWidth, height: imageHeight })}
          className={isCover ? 'object-cover' : 'object-contain max-h-[500px] sm:max-h-[600px] md:max-h-[800px] lg:max-h-[1000px] w-auto h-auto'}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 775px"
        />
      </div>
    );

    const videoElement = hasVideo && videoUrl && (
      <div className="relative w-full overflow-hidden aspect-video">
        <MediaRenderer
          embedUrl={videoUrl}
          mediaVariant="embed"
          className="w-full h-full"
          containerClassName="relative w-full h-full"
          priority={false}
          locale={locale}
          alt="Video content"
        />
      </div>
    );

    const hasMedia = hasImage || hasVideo;
    const mediaElement = hasImage ? imageElement : (hasVideo ? videoElement : null);

    return (
      <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 py-12">
        <div className="xl:max-w-[1550px] mx-auto">
          {hasMedia ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-12 items-start">
              {imageOnRight ? (
                <>
                  <div className="w-full md:col-span-1">
                    {contentElement}
                  </div>
                  <div className="w-full md:col-span-1">
                    {mediaElement}
                  </div>
                </>
              ) : (
                <>
                  <div className="w-full md:col-span-1">
                    {mediaElement}
                  </div>
                  <div className="w-full md:col-span-1">
                    {contentElement}
                  </div>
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

  const hasLeftContent = slice.primary.left_column_content && slice.primary.left_column_content.length > 0;
  const hasRightContent = slice.primary.right_column_content && slice.primary.right_column_content.length > 0;
  const hasBothColumns = hasLeftContent && hasRightContent;

  const leftAlignment = (slice.primary.left_column_text_alignment || 'left') as TextAlignment;
  const rightAlignment = (slice.primary.right_column_text_alignment || 'left') as TextAlignment;

  return (
    <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 py-12">
      <div className="xl:max-w-[1550px] mx-auto">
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
