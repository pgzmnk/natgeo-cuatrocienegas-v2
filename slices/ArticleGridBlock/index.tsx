"use client";

import { FC, useRef } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { isFilled } from "@prismicio/client";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import RichText from "@/components/RichText";
import type { FontFamily, TextAlignment } from '@/config/typography';
import { useLocale } from "@/utils/clientLocaleUtils";
import { asText } from '@prismicio/client';

gsap.registerPlugin(ScrollTrigger);
export type ArticleGridBlockProps = SliceComponentProps<Content.ArticleGridBlockSlice>;

// Helper function to extract YouTube video ID from URL
const getYouTubeVideoId = (url: string): string | null => {
  if (!url) return null;

  // Handle various YouTube URL formats
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
};

const MediaComponent: FC<{
  media: Content.ArticleGridBlockSlice['primary']['left_column_media_above_content'];
  position: 'above' | 'below';
  columnSide: 'left' | 'right';
}> = ({ media, position, columnSide }) => {
  const mediaRef = useRef<HTMLDivElement>(null);
  const { locale } = useLocale();

  // Convert locale to full language code for YouTube
  const youtubeLang = locale === 'es' ? 'es' : 'en';
  const youtubeCCLang = locale === 'es' ? 'es' : 'en';

  const mediaText = media?.text ? (typeof media.text === 'string' ? media.text : asText(media.text)) : '';
  const youtubeVideoId = mediaText ? getYouTubeVideoId(mediaText) : null;
  const isMediaFilled = isFilled.linkToMedia(media) && !youtubeVideoId;
  const isVideo = isMediaFilled && media.url.match(/\.(mp4|webm|ogg|mov)(\?|$)/i);

  useGSAP(() => {
    if (!mediaRef.current) return;

    gsap.set(mediaRef.current, {
      clipPath: "polygon(15% 0%, 85% 0%, 85% 100%, 15% 100%)",
    });

    ScrollTrigger.create({
      trigger: mediaRef.current,
      start: "top 80%",
      end: "center center",
      scrub: 1,
      invalidateOnRefresh: true,
      animation: gsap.to(mediaRef.current, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        ease: "power2.inOut",
      }),
    });
  }, []);

  if (!isMediaFilled && !youtubeVideoId) return null;

  const containerClassName = position === 'above' ? 'mb-8' : 'mt-8';

  // Extend media to the outer edge only (left column -> left edge, right column -> right edge)
  // This maintains the grid but gives more space to the media
  const extendClassName = columnSide === 'left'
    ? '-ml-4 sm:-ml-6 lg:-ml-8' // Extend left column media to left edge only
    : '-mr-4 sm:-mr-6 lg:-mr-8'; // Extend right column media to right edge only

  return (
    <div className={`${containerClassName} w-full ${extendClassName}`}>
      <div
        ref={mediaRef}
        className="relative w-full overflow-hidden shadow-lg"
        style={{
          aspectRatio: '16/9',
          willChange: 'clip-path'
        }}
      >
        {youtubeVideoId ? (
          <iframe
            src={`https://www.youtube.com/embed/${youtubeVideoId}?enablejsapi=1&autoplay=0&mute=0&loop=1&playlist=${youtubeVideoId}&controls=1&showinfo=0&rel=0&modestbranding=1&cc_load_policy=1&cc_lang_pref=${youtubeCCLang}&hl=${youtubeLang}`}
            className="absolute inset-0 w-full h-full"
            style={{ pointerEvents: 'auto', zIndex: 1 }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            title="YouTube video"
            loading="eager"
          />
        ) : isVideo ? (
          <video
            src={media.url}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover"
          >
            <source src={media.url} type="video/mp4" />
          </video>
        ) : isMediaFilled ? (
          <Image
            src={media.url}
            alt={mediaText || "Media content"}
            fill
            className="object-cover"
            sizes="100vw"
            priority={position === 'above'}
          />
        ) : null}
      </div>
      {(mediaText && !youtubeVideoId) && (
        <figcaption className="text-sm mt-3 text-center italic opacity-80">
          {mediaText}
        </figcaption>
      )}
    </div>
  );
};


const ArticleGridBlock: FC<ArticleGridBlockProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#1e1e1e';

  const hasLeftContent = slice.primary.left_column_content && slice.primary.left_column_content.length > 0;
  const hasRightContent = slice.primary.right_column_content && slice.primary.right_column_content.length > 0;
  const hasBothColumns = hasLeftContent && hasRightContent;

  const leftColumnTextColor = slice.primary.left_column_text_color || mainColor;
  const rightColumnTextColor = slice.primary.right_column_text_color || mainColor;

  const leftAlignment = (slice.primary.left_column_text_alignment || 'left') as TextAlignment;
  const leftFontFamily = (slice.primary.left_column_font_family || 'switzer') as FontFamily;

  const rightAlignment = (slice.primary.right_column_text_alignment || 'left') as TextAlignment;
  const rightFontFamily = (slice.primary.right_column_font_family || 'switzer') as FontFamily;

  return (
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 sm:px-6 lg:px-8 py-12 md:py-16 lg:py-20">
      <div className="max-w-[1400px] mx-auto">
        <div className={hasBothColumns ? "grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 lg:gap-16" : "max-w-4xl mx-auto w-full"}>
          {hasLeftContent && (
            <div className="w-full">
              <MediaComponent media={slice.primary.left_column_media_above_content} position="above" columnSide="left" />
              <RichText
                field={slice.primary.left_column_content}
                config={{
                  textColor: leftColumnTextColor,
                  direction: 'left',
                  textAlign: leftAlignment,
                  animated: true,
                  headingFont: leftFontFamily,
                  bodyFont: leftFontFamily,
                  responsive: true
                }}
              />
              <MediaComponent
                media={slice.primary.left_column_media_below_content}
                position="below"
                columnSide="left"
              />
            </div>
          )}
          {hasRightContent && (
            <div className="w-full">
              <MediaComponent
                media={slice.primary.right_column_media_above_content}
                position="above"
                columnSide="right"
              />
              <div className="w-full">
                <RichText
                  field={slice.primary.right_column_content}
                  config={{
                    textColor: rightColumnTextColor,
                    direction: 'left',
                    textAlign: rightAlignment,
                    animated: true,
                    headingFont: rightFontFamily,
                    bodyFont: rightFontFamily,
                    responsive: true
                  }}
                />
              </div>
              <MediaComponent
                media={slice.primary.right_column_media_below_content}
                position="below"
                columnSide="right"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ArticleGridBlock;
