"use client";

import { FC, useRef } from "react";
import { Content, isFilled, asText } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import RichText from "@/components/RichText";
import type { FontFamily, TextAlignment } from '@/config/typography';
import { useLocale } from "@/utils/clientLocaleUtils";

gsap.registerPlugin(ScrollTrigger);

export type ArticleGridBlockProps = SliceComponentProps<Content.ArticleGridBlockSlice>;

const getYouTubeVideoId = (url: string): string | null => {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
};

const MediaComponent: FC<{
  media: Content.ArticleGridBlockSlice['primary']['left_column_media_above_content'];
  position: 'above' | 'below';
}> = ({ media, position }) => {
  const mediaRef = useRef<HTMLDivElement>(null);
  const { locale } = useLocale();
  const youtubeLang = locale === 'es' ? 'es' : 'en';

  const mediaText = media?.text ? (typeof media.text === 'string' ? media.text : asText(media.text)) : '';
  const youtubeVideoId = mediaText ? getYouTubeVideoId(mediaText) : null;
  const isMediaFilled = isFilled.linkToMedia(media) && !youtubeVideoId;
  const isVideo = isMediaFilled && media.url.match(/\.(mp4|webm|ogg|mov)(\?|$)/i);

  useGSAP(() => {
    if (!mediaRef.current) return;

    gsap.set(mediaRef.current, { clipPath: "polygon(15% 0%, 85% 0%, 85% 100%, 15% 100%)" });

    ScrollTrigger.create({
      trigger: mediaRef.current,
      start: "top 80%",
      end: "center center",
      scrub: 1,
      invalidateOnRefresh: true,
      animation: gsap.to(mediaRef.current, { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", ease: "power2.inOut" }),
    });
  }, []);

  if (!isMediaFilled && !youtubeVideoId) return null;

  return (
    <div className={position === 'above' ? 'mb-6 md:mb-8' : 'mt-6 md:mt-8'}>
      <div ref={mediaRef} className="relative w-full overflow-hidden rounded-sm" style={{ aspectRatio: '16/9', willChange: 'clip-path' }}>
        {youtubeVideoId ? (
          <iframe
            src={`https://www.youtube.com/embed/${youtubeVideoId}?enablejsapi=1&autoplay=0&mute=0&loop=1&playlist=${youtubeVideoId}&controls=1&showinfo=0&rel=0&modestbranding=1&cc_load_policy=1&cc_lang_pref=${youtubeLang}&hl=${youtubeLang}`}
            className="absolute inset-0 w-full h-full"
            style={{ pointerEvents: 'auto', zIndex: 1 }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            title="YouTube video"
            loading="eager"
          />
        ) : isVideo ? (
          <video src={media.url} autoPlay muted loop playsInline preload="auto" className="absolute inset-0 w-full h-full object-cover">
            <source src={media.url} type="video/mp4" />
          </video>
        ) : isMediaFilled ? (
          <Image src={media.url} alt={mediaText || "Media content"} fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" priority={position === 'above'} />
        ) : null}
      </div>
      {mediaText && !youtubeVideoId && (
        <figcaption className="text-sm mt-3 text-left font-inter text-black/60 italic">{mediaText}</figcaption>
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
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-12">
      <div className="max-w-5xl mx-auto">
        <div className={hasBothColumns ? "grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 lg:gap-12" : "w-full"}>
          {hasLeftContent && (
            <div className="w-full">
              <MediaComponent media={slice.primary.left_column_media_above_content} position="above" />
              <RichText
                field={slice.primary.left_column_content}
                config={{
                  textColor: leftColumnTextColor,
                  direction: 'left',
                  textAlign: leftAlignment,
                  animated: true,
                  headingFont: leftFontFamily,
                  bodyFont: 'inter',
                  responsive: true,
                  maxWidth: '100%'
                }}
              />
              <MediaComponent media={slice.primary.left_column_media_below_content} position="below" />
            </div>
          )}
          {hasRightContent && (
            <div className="w-full">
              <MediaComponent media={slice.primary.right_column_media_above_content} position="above" />
              <RichText
                field={slice.primary.right_column_content}
                config={{
                  textColor: rightColumnTextColor,
                  direction: 'left',
                  textAlign: rightAlignment,
                  animated: true,
                  headingFont: rightFontFamily,
                  bodyFont: 'inter',
                  responsive: true,
                  maxWidth: '100%'
                }}
              />
              <MediaComponent media={slice.primary.right_column_media_below_content} position="below" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ArticleGridBlock;
