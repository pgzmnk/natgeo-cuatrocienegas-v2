"use client";

import { FC, useRef, useEffect } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import useWindowSize from "@/hooks/useWindowSize";
import MemoizedAnimatedSubs from "@/animations/AnimatedSubs";
import MediaRenderer from "@/components/MediaRenderer";
import RichText from "@/components/RichText";
import { useLocale } from "@/utils/clientLocaleUtils";

gsap.registerPlugin(ScrollTrigger);

export type MediaScaleProps = SliceComponentProps<Content.MediaScaleSlice>;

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

const MediaScale: FC<MediaScaleProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const { windowWidth } = useWindowSize();
  const { locale } = useLocale();

  const centerPhrase = slice.primary.center_phrase;
  const isEmbedVariation = slice.variation === 'embed';
  const youtubeFromMediaText = !isEmbedVariation && slice.primary.media?.text ? getYouTubeVideoId(slice.primary.media.text) : null;
  const hasMedia = !isEmbedVariation && isFilled.linkToMedia(slice.primary.media) && !youtubeFromMediaText;
  const embedUrl = isEmbedVariation ? (slice.primary.embed_url as string) : (youtubeFromMediaText ? `https://www.youtube.com/watch?v=${youtubeFromMediaText}` : null);
  const hasEmbed = (isEmbedVariation && embedUrl) || youtubeFromMediaText;
  const shouldRenderContent = hasMedia || hasEmbed;

  useGSAP(() => {
    if (!containerRef.current || !revealRef.current) return;

    gsap.set(revealRef.current, { clipPath: "polygon(15% 0%, 85% 0%, 85% 100%, 15% 100%)" });

    const trigger = ScrollTrigger.create({
      id: `media-scale-${Date.now()}`,
      trigger: containerRef.current,
      start: "top 80%",
      end: "center center",
      scrub: 1,
      invalidateOnRefresh: true,
      animation: gsap.to(revealRef.current, { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", ease: "power2.inOut" }),
    });

    return () => { trigger.kill(); };
  }, []);

  // Width only. windowHeight changes every time the mobile URL bar moves, which
  // forced a full ScrollTrigger.refresh() mid-scroll on phones. The trigger below
  // uses invalidateOnRefresh, so it still re-measures on the refreshes that do run.
  useEffect(() => {
    const timeoutId = setTimeout(() => ScrollTrigger.refresh(), 100);
    return () => clearTimeout(timeoutId);
  }, [windowWidth]);

  if (!shouldRenderContent) {
    return (
      <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center text-gray-600">
          <p className="text-lg">Media content is not available</p>
          <p className="text-sm mt-2">Please check the media source</p>
        </div>
      </section>
    );
  }

  const hasTitle = slice.primary.media_title;
  const hasSubtitle = slice.primary.media_subtitle;

  return (
    <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="h-fit flex flex-col items-center justify-center overflow-hidden">
      {(hasTitle || hasSubtitle) && (
        <div className="w-full py-12 section-cinematic-content">
          <div className="max-w-5xl mx-auto">
            {hasTitle && (
              <MemoizedAnimatedSubs
                phrase={slice.primary.media_title || ''}
                as="h3"
                className="font-switzer font-semibold text-black leading-tight"
                style={{ fontSize: 'clamp(1.5rem, 2.5vw + 0.5rem, 2rem)' }}
                direction="left"
                once={true}
              />
            )}
            {hasSubtitle && (
              <MemoizedAnimatedSubs
                phrase={slice.primary.media_subtitle || ''}
                as="p"
                className="font-inter text-black/70 mt-2 leading-relaxed"
                style={{ fontSize: 'clamp(0.875rem, 1vw + 0.25rem, 1rem)' }}
                direction="left"
                once={true}
              />
            )}
          </div>
        </div>
      )}

      <div ref={revealRef} className="relative w-full aspect-video" style={{ willChange: "clip-path" }}>
        {hasEmbed && embedUrl ? (
          <MediaRenderer embedUrl={embedUrl} mediaVariant="embed" className="w-full h-full" containerClassName="relative w-full h-full" priority={false} locale={locale} />
        ) : hasMedia ? (
          <MediaRenderer mediaSource={slice.primary.media} mediaVariant="media" className="w-full h-full object-cover" containerClassName="relative w-full h-full" priority={false} />
        ) : null}

        {centerPhrase && isFilled.richText(centerPhrase) && (
          <div className="absolute inset-0 w-full h-full flex items-center justify-center z-20 pointer-events-none">
            <div className="max-w-4xl mx-auto section-cinematic-content">
              <RichText field={centerPhrase} config={{ textColor: '#ffffff', textAlign: 'text-center', animated: false, maxWidth: '100%' }} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default MediaScale;
