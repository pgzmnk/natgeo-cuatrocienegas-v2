"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import parse, { Element, HTMLReactParserOptions } from "html-react-parser";
import { MEDIA_SIZES, transformWebflowPageImageSrc } from "@/lib/mediaSizing";

interface WebflowRichTextClientProps {
  html: string | null;
  lightboxUrl: string | null;
  videoUrl: string | null;
  textColor?: string;
  backgroundColor?: string;
}

function DeferredIframe({
  src,
  title,
  className,
}: {
  src: string;
  title: string;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || shouldRender) return;
    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: IdleRequestCallback,
        options?: IdleRequestOptions
      ) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const onIdle = () => setShouldRender(true);
    if (idleWindow.requestIdleCallback && idleWindow.cancelIdleCallback) {
      const id = idleWindow.requestIdleCallback(onIdle, { timeout: 1500 });
      return () => idleWindow.cancelIdleCallback?.(id);
    }
    const timeout = window.setTimeout(onIdle, 900);
    return () => window.clearTimeout(timeout);
  }, [isVisible, shouldRender]);

  return (
    <div ref={hostRef}>
      {shouldRender ? (
        <iframe className={className} src={src} title={title} loading="lazy" allowFullScreen />
      ) : (
        <div
          style={{
            minHeight: "min(35vh, 24rem)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--color-beige)",
            border: "1px solid rgba(208, 200, 180, 0.25)",
            fontFamily: "var(--font-averia-serif-libre)",
          }}
        >
          Loading media...
        </div>
      )}
    </div>
  );
}

export default function WebflowRichTextClient({
  html,
  lightboxUrl,
  videoUrl,
  textColor = "#ffffff",
  backgroundColor,
}: WebflowRichTextClientProps) {
  const richTextContent = useMemo(() => {
    if (!html) return null;

    const options: HTMLReactParserOptions = {
      replace(domNode) {
        if (!(domNode as Element).name) return undefined;
        const node = domNode as Element;

        if (node.name === "img") {
          const src = node.attribs?.src ?? "";
          const alt = node.attribs?.alt ?? "";
          const width = Number(node.attribs?.width || 1200);
          const height = Number(node.attribs?.height || 800);
          const safeWidth = Number.isFinite(width) && width > 0 ? width : 1200;
          const safeHeight = Number.isFinite(height) && height > 0 ? height : 800;
          const ratio = `${safeWidth} / ${safeHeight}`;
          const transformedSrc = transformWebflowPageImageSrc(src, 1024);

          return (
            <span className="block my-8 sm:my-12 relative w-full" style={{ aspectRatio: ratio }}>
              <Image
                src={transformedSrc}
                alt={alt}
                fill
                className="object-cover rounded-lg"
                sizes={MEDIA_SIZES.richTextInline}
                loading="lazy"
              />
            </span>
          );
        }

        if (node.name === "iframe") {
          const src = node.attribs?.src ?? "";
          const title = node.attribs?.title ?? "Embedded media";
          if (!src) return null;
          return (
            <Suspense fallback={<div>Loading media...</div>}>
              <DeferredIframe src={src} title={title} />
            </Suspense>
          );
        }

        return undefined;
      },
    };

    return parse(html, options);
  }, [html]);

  return (
    <>
      {richTextContent ? (
        <div className="webflow-richtext" style={{ color: textColor, backgroundColor }}>
          {richTextContent}
        </div>
      ) : !videoUrl ? (
        <div className="webflow-richtext webflow-richtext--empty" style={{ color: textColor }}>
          <p>Content coming soon.</p>
        </div>
      ) : null}
      {lightboxUrl ? (
        <section className="webflow-lightbox webflow-lightbox--divider">
          <p className="webflow-lightbox__title">Photo Gallery</p>
          <Suspense fallback={<div>Loading gallery...</div>}>
            <DeferredIframe className="webflow-lightbox__frame" src={lightboxUrl} title="Article photo gallery" />
          </Suspense>
        </section>
      ) : null}
      {videoUrl ? (
        <section className="webflow-lightbox webflow-lightbox--divider">
          <p className="webflow-lightbox__title">Video</p>
          <Suspense fallback={<div>Loading video...</div>}>
            <DeferredIframe className="webflow-lightbox__frame" src={videoUrl} title="Article video" />
          </Suspense>
        </section>
      ) : null}
    </>
  );
}
