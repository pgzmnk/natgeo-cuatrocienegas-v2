"use client";

import { FC, useRef, useEffect } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isFilled } from "@prismicio/client";
import useWindowSize from "@/hooks/useWindowSize";
import MemoizedAnimatedSubs from "@/animations/AnimatedSubs";
import MediaRenderer from "@/components/MediaRenderer";
import RichText from "@/components/RichText";
import { useLocale } from "@/utils/clientLocaleUtils";

gsap.registerPlugin(ScrollTrigger);

/**
 * Props for `MediaScale`.
 */
export type MediaScaleProps = SliceComponentProps<Content.MediaScaleSlice>;

/**
 * Component for "MediaScale" Slices.
 */
// Helper function to extract YouTube video ID from URL
const getYouTubeVideoId = (url: string): string | null => {
  if (!url) return null;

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

const MediaScale: FC<MediaScaleProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const { windowWidth, windowHeight } = useWindowSize();
  const { locale } = useLocale();

  const centerPhrase = slice.primary.center_phrase;
  const isEmbedVariation = slice.variation === 'embed';

  // Check if media field contains a YouTube URL in the text field
  const youtubeFromMediaText = !isEmbedVariation && slice.primary.media?.text ?
    getYouTubeVideoId(slice.primary.media.text) : null;

  const hasMedia = !isEmbedVariation && isFilled.linkToMedia(slice.primary.media) && !youtubeFromMediaText;
  const embedUrl = isEmbedVariation ? (slice.primary.embed_url as string) :
    (youtubeFromMediaText ? `https://www.youtube.com/watch?v=${youtubeFromMediaText}` : null);
  const hasEmbed = (isEmbedVariation && embedUrl) || youtubeFromMediaText;
  const shouldRenderContent = hasMedia || hasEmbed;

  useGSAP(() => {
    if (!containerRef.current || !revealRef.current) return;

    gsap.set(revealRef.current, {
      clipPath: "polygon(15% 0%, 85% 0%, 85% 100%, 15% 100%)",
    });

    const trigger = ScrollTrigger.create({
      id: `media-scale-${Date.now()}`,
      trigger: containerRef.current,
      start: "top 80%",
      end: "center center",
      scrub: 1,
      invalidateOnRefresh: true,
      animation: gsap.to(revealRef.current, {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        ease: "power2.inOut",
      }),
    });

    return () => {
      trigger.kill();
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      ScrollTrigger.refresh();
    };

    const timeoutId = setTimeout(handleResize, 100);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [windowWidth, windowHeight]);

  if (!shouldRenderContent) {
    return (
      <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center text-gray-600">
          <p className="text-lg">Media content is not available</p>
          <p className="text-sm mt-2">Please check the media source</p>
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="h-fit flex flex-col items-center justify-center overflow-hidden">
      <div className="relative w-full py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="max-w-[1400px] mx-auto flex flex-col items-start justify-center">
          <MemoizedAnimatedSubs phrase={slice.primary.media_title || ''} as="h2" className="text-xl md:text-2xl lg:text-2xl tracking-tight font-inter text-black" direction="left" once={true} />
          <MemoizedAnimatedSubs phrase={slice.primary.media_subtitle || ''} as="p" className="text-xs font-inter text-black max-w-[200px]" direction="left" once={true} />
        </div>
      </div>
      <div ref={revealRef} className="relative w-full aspect-video" style={{ willChange: "clip-path" }}>
        {hasEmbed && embedUrl ? (
          <MediaRenderer
            embedUrl={embedUrl}
            mediaVariant="embed"
            className="w-full h-full"
            containerClassName="relative w-full h-full"
            priority={false}
            locale={locale}
          />
        ) : hasMedia ? (
          <MediaRenderer
            mediaSource={slice.primary.media}
            mediaVariant="media"
            className="w-full h-full object-cover"
            containerClassName="relative w-full h-full"
            priority={false}
          />
        ) : null}

        {centerPhrase && isFilled.richText(centerPhrase) && (
          <div className="absolute inset-0 w-full h-full flex items-center justify-center z-20 pointer-events-none">
            <div className="max-w-6xl mx-auto px-8 md:px-12 lg:px-16">
              <RichText
                field={centerPhrase}
                config={{
                  textColor: '#ffffff',
                  textAlign: 'text-center',
                  animated: false,
                  maxWidth: '100%'
                }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default MediaScale;
