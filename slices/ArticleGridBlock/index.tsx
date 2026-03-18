"use client";

import { FC } from "react";
import { Content, isFilled, RichTextField, RTNode } from "@prismicio/client";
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

interface VideoSegment {
  type: 'video';
  videoUrl: string;
  textAfter: RichTextField;
}

interface TextSegment {
  type: 'text';
  content: RichTextField;
}

type ContentSegment = VideoSegment | TextSegment;

const parseYouTubeTags = (field: RichTextField): ContentSegment[] => {
  if (!field || !Array.isArray(field)) {
    return [{ type: 'text', content: field }];
  }

  const segments: ContentSegment[] = [];
  let currentText: RichTextField = [];
  let currentIndex = 0;
  const videoIndices: number[] = [];

  // Find all YouTube tags and their indices
  for (let i = 0; i < field.length; i++) {
    const block = field[i];
    if (block.type === 'paragraph' && block.text) {
      const youtubeMatch = block.text.match(/<youtube>(.*?)<\/youtube>/i);
      if (youtubeMatch && youtubeMatch[1]) {
        videoIndices.push(i);
      }
    }
  }

  if (videoIndices.length === 0) {
    return [{ type: 'text', content: field }];
  }

  // Process each video
  for (let vidIdx = 0; vidIdx < videoIndices.length; vidIdx++) {
    const videoIndex = videoIndices[vidIdx];
    const nextVideoIndex = vidIdx < videoIndices.length - 1 ? videoIndices[vidIdx + 1] : field.length;
    const block = field[videoIndex];

    if (block.type === 'paragraph' && block.text) {
      const youtubeMatch = block.text.match(/<youtube>(.*?)<\/youtube>/i);
      if (youtubeMatch && youtubeMatch[1]) {
        const videoUrl = youtubeMatch[1].trim();

        // Add text before this video
        if (currentIndex < videoIndex) {
          currentText = [...currentText, ...field.slice(currentIndex, videoIndex)] as RichTextField;
        }

        // Check if there's text before the YouTube tag in the same paragraph
        const textBefore = block.text.split(/<youtube>/i)[0].trim();
        if (textBefore) {
          currentText = [
            ...currentText,
            {
              ...block,
              text: textBefore
            }
          ] as RichTextField;
        }

        // Add accumulated text as a segment if it exists
        if (currentText.length > 0) {
          segments.push({ type: 'text', content: currentText });
          currentText = [];
        }

        // Extract text after the YouTube tag in the same paragraph and all blocks until next video
        const textAfterInBlock = block.text.replace(/<youtube>.*?<\/youtube>/i, '').trim();
        const afterVideo: RTNode[] = [];

        if (textAfterInBlock) {
          afterVideo.push({
            ...block,
            text: textAfterInBlock
          });
        }

        // Add all blocks after this video block until the next video
        if (videoIndex + 1 < nextVideoIndex) {
          afterVideo.push(...field.slice(videoIndex + 1, nextVideoIndex));
        }

        // Add video segment
        segments.push({
          type: 'video',
          videoUrl,
          textAfter: afterVideo as RichTextField
        });

        currentIndex = nextVideoIndex;
      }
    }
  }

  // Add any remaining text after the last video
  if (currentIndex < field.length) {
    currentText = [...currentText, ...field.slice(currentIndex)] as RichTextField;
  }
  if (currentText.length > 0) {
    segments.push({ type: 'text', content: currentText });
  }

  return segments;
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

    // Parse RichText for YouTube tags
    const contentField = hasContent ? (slice.primary as { content: Content.ArticleGridBlockSliceOneColumnPrimary["content"] }).content : [];
    const contentSegments = parseYouTubeTags(contentField as RichTextField);
    const hasYouTubeInText = contentSegments.some(seg => seg.type === 'video' && isYouTubeUrl(seg.videoUrl));

    // If YouTube is in text, it takes priority over field video
    const effectiveVideoUrl = hasYouTubeInText ? null : (hasVideo ? videoUrl : null);
    const effectiveHasVideo = effectiveVideoUrl !== null && isYouTubeUrl(effectiveVideoUrl);

    const richTextConfig = {
      textColor: textColor,
      direction: 'left' as const,
      textAlign: textAlignment,
      animated: true,
      headingFont: 'switzer' as const,
      bodyFont: 'inter' as const,
      responsive: true,
      maxWidth: '100%',
      headingMargins: true,
    };

    const contentElement = hasContent && !hasYouTubeInText ? (
      <div className="w-full flex flex-col">
        <RichText field={contentField as RichTextField} config={richTextConfig} />
      </div>
    ) : null;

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

    const videoElement = effectiveHasVideo && effectiveVideoUrl && (
      <div className="relative w-full overflow-hidden aspect-video">
        <MediaRenderer
          embedUrl={effectiveVideoUrl}
          mediaVariant="embed"
          className="w-full h-full"
          containerClassName="relative w-full h-full"
          priority={false}
          locale={locale}
          alt="Video content"
        />
      </div>
    );

    const hasMedia = hasImage || effectiveHasVideo;
    const mediaElement = hasImage ? imageElement : (effectiveHasVideo ? videoElement : null);

    // Special layout for YouTube in text
    if (hasYouTubeInText) {
      return (
        <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16">
          <div className="max-w-[1100px] mx-auto">
            {contentSegments.map((segment, segmentIndex) => {
              if (segment.type === 'text') {
                return (
                  <div key={`text-${segmentIndex}`} className={segmentIndex > 0 ? 'mt-6 md:mt-8' : ''}>
                    <RichText field={segment.content} config={richTextConfig} />
                  </div>
                );
              } else {
                // Video segment
                const videoUrl = segment.videoUrl;
                if (!isYouTubeUrl(videoUrl)) return null;

                const videoEl = (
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

                const textAfterEl = segment.textAfter.length > 0 && (
                  <RichText field={segment.textAfter} config={richTextConfig} />
                );

                return (
                  <div key={`video-${segmentIndex}`} className={segmentIndex > 0 ? 'mt-6 md:mt-8' : ''}>
                    {imageOnRight ? (
                      <div className="relative w-full">
                        <div className="md:float-right md:w-[calc(42%-0.75rem)] md:ml-6 lg:w-[calc(42%-1rem)] lg:ml-8 xl:w-[calc(42%-1.5rem)] xl:ml-10 mb-6 md:mb-8 lg:mb-12">
                          {videoEl}
                        </div>
                        <div>
                          {textAfterEl}
                        </div>
                        <div className="clear-both"></div>
                      </div>
                    ) : (
                      <div className="relative w-full">
                        <div className="md:float-left md:w-[calc(42%-0.75rem)] md:mr-6 lg:w-[calc(42%-1rem)] lg:mr-8 xl:w-[calc(42%-1.5rem)] xl:mr-10 mb-6 md:mb-8 lg:mb-12">
                          {videoEl}
                        </div>
                        <div>
                          {textAfterEl}
                        </div>
                        <div className="clear-both"></div>
                      </div>
                    )}
                  </div>
                );
              }
            })}
          </div>
        </section>
      );
    }

    // Special layout for image with text wrapping (reusing YouTube video logic)
    if (hasImage && hasContent) {
      return (
        <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16">
          <div className="max-w-[1100px] mx-auto">
            <div className="relative w-full">
              {imageOnRight ? (
                <>
                  <div className="md:float-right md:w-[calc(42%-0.75rem)] md:ml-6 lg:w-[calc(42%-1rem)] lg:ml-8 xl:w-[calc(42%-1.5rem)] xl:ml-10 mb-6 md:mb-8 lg:mb-12">
                    {imageElement}
                  </div>
                  <div>
                    <RichText field={contentField as RichTextField} config={richTextConfig} />
                  </div>
                  <div className="clear-both"></div>
                </>
              ) : (
                <>
                  <div className="md:float-left md:w-[calc(42%-0.75rem)] md:mr-6 lg:w-[calc(42%-1rem)] lg:mr-8 xl:w-[calc(42%-1.5rem)] xl:mr-10 mb-6 md:mb-8 lg:mb-12">
                    {imageElement}
                  </div>
                  <div>
                    <RichText field={contentField as RichTextField} config={richTextConfig} />
                  </div>
                  <div className="clear-both"></div>
                </>
              )}
            </div>
          </div>
        </section>
      );
    }

    return (
      <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16">
        <div className={`mx-auto ${hasMedia ? 'max-w-[1100px]' : 'max-w-[720px]'}`}>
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
    <section id={sectionId} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16">
      <div className="max-w-[1100px] mx-auto">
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
                  maxWidth: '100%',
                  headingMargins: true,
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
                  maxWidth: '100%',
                  headingMargins: true,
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
