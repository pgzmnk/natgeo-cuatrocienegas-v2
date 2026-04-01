'use client';

import { FC, useMemo, RefObject } from 'react';
import Image from 'next/image';
import { isFilled, LinkToMediaField, FieldState } from '@prismicio/client';
import { MEDIA_SIZES } from '@/lib/mediaSizing';

interface MediaRendererProps {
  mediaSource?: LinkToMediaField<FieldState, "Image" | "Video"> | null;
  mediaVariant?: string;
  embedUrl?: string;
  alt?: string;
  className?: string;
  containerClassName?: string;
  priority?: boolean;
  iframeRef?: RefObject<HTMLIFrameElement> | null;
  locale?: string;
}

/**
 * Converts YouTube URLs to embed format with improved controls
 */
const convertToEmbedUrl = (url: string, locale: string = 'en'): string => {
  if (!url) return url;

  let videoId = '';
  let embedUrl = url;

  const embedMatch = url.match(/(?:youtube\.com|youtube-nocookie\.com)\/embed\/([a-zA-Z0-9_-]+)/);
  if (embedMatch && embedMatch[1]) {
    videoId = embedMatch[1];
    embedUrl = url.split('?')[0];
  } else {
    const watchMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (watchMatch && watchMatch[1]) {
      videoId = watchMatch[1];
      embedUrl = `https://www.youtube.com/embed/${videoId}`;
    } else {
      return url;
    }
  }

  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '0',  // Don't autoplay, controlled via JS based on visibility
    mute: '0',  // Start unmuted when played
    loop: '1',
    playlist: videoId,
    controls: '1',  // Show controls
    modestbranding: '1',
    playsinline: '1',
    rel: '0',
    showinfo: '0',
    cc_load_policy: '1',  // Show captions by default
    cc_lang_pref: locale  // Set caption language preference
  });

  return `${embedUrl}?${params.toString()}`;
};

const MediaRenderer: FC<MediaRendererProps> = ({
  mediaSource,
  mediaVariant = 'media',
  embedUrl,
  alt = 'Media content',
  className = 'w-full h-full object-cover',
  containerClassName = 'relative w-full h-full',
  priority = false,
  iframeRef,
  locale = 'en'
}) => {
  const renderedMedia = useMemo(() => {
    if (mediaVariant === 'embed' && embedUrl) {
      const finalEmbedUrl = convertToEmbedUrl(embedUrl, locale);
      return (
        <iframe
          ref={iframeRef}
          src={finalEmbedUrl}
          className={className}
          style={{ pointerEvents: 'auto', zIndex: 1 }}
          title={alt}
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          frameBorder="0"
          loading="eager"
        />
      );
    }

    if (mediaVariant === 'media' && isFilled.linkToMedia(mediaSource)) {
      const url = mediaSource.url;
      const isVideo = url.match(/\.(mp4|webm|ogg|mov|avi|mkv|flv)(\?|$)/i);

      if (isVideo) {
        return (
          <video key={url} src={url} autoPlay muted loop playsInline preload="auto" className={className}>
            <source src={url} type="video/mp4" />
          </video>
        );
      }

      return (
        <Image key={url} src={url} alt={alt} fill className={className} sizes={MEDIA_SIZES.mediaFullBleed} priority={priority} />
      );
    }

    return null;
  }, [mediaSource, mediaVariant, embedUrl, className, alt, priority, iframeRef, locale]);

  return <div className={containerClassName}>{renderedMedia}</div>;
};

export default MediaRenderer;
