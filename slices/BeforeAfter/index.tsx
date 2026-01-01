"use client";

import { FC, useRef, useId } from "react";
import { Content, RichTextField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isFilled } from "@prismicio/client";
import RichText from '@/components/RichText';
import useWindowSize from '@/hooks/useWindowSize';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export type BeforeAfterProps = SliceComponentProps<Content.BeforeAfterSlice>;

type BeforeAfterPrimaryWithCaptions = Content.BeforeAfterSliceDefaultPrimary & {
  before_title?: RichTextField;
  before_subtitle?: RichTextField;
  after_title?: RichTextField;
  after_subtitle?: RichTextField;
};

const FADE_DURATION = 0.4;

const BeforeAfter: FC<BeforeAfterProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const afterImageRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const beforeIndicatorRef = useRef<HTMLDivElement>(null);
  const afterIndicatorRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  const uniqueId = useId();
  const { windowWidth } = useWindowSize();
  const isMobile = windowWidth < 768;
  const sectionHeight = isMobile ? '100vh' : '300vh';

  useGSAP(() => {
    if (!containerRef.current || !imageContainerRef.current || !afterImageRef.current || !beforeIndicatorRef.current || !afterIndicatorRef.current || !overlayRef.current) return;

    const container = containerRef.current;
    const imageContainer = imageContainerRef.current;
    const afterImage = afterImageRef.current;
    const divider = dividerRef.current;
    const beforeIndicator = beforeIndicatorRef.current;
    const afterIndicator = afterIndicatorRef.current;
    const overlay = overlayRef.current;

    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }
    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!isMobile) e.preventDefault();
    };

    container.addEventListener('touchmove', handleTouchMove, { passive: false });

    gsap.set(overlay, { opacity: 0 });
    gsap.set(imageContainer, { opacity: 1 });
    gsap.set(afterImage, { clipPath: "inset(0 0 0 0)" });
    if (divider) gsap.set(divider, { left: "0%", opacity: 1 });
    gsap.set(beforeIndicator, { opacity: 1 });
    gsap.set(afterIndicator, { opacity: 0 });

    timelineRef.current = gsap.timeline({
      scrollTrigger: {
        id: uniqueId,
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5,
        pin: imageContainer,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        fastScrollEnd: true,
      },
    });

    scrollTriggerRef.current = timelineRef.current.scrollTrigger as ScrollTrigger;

    timelineRef.current
      .fromTo(afterImage,
        { clipPath: "inset(0 0 0 0)" },
        { clipPath: "inset(0 0 0 100%)", duration: 0.6, ease: "power2.inOut" },
        0.1
      )
      .to(beforeIndicator,
        { opacity: 0, duration: 0.15, ease: "power2.out" },
        0.4
      )
      .to(afterIndicator,
        { opacity: 1, duration: 0.15, ease: "power2.out" },
        0.5
      );

    if (divider) {
      timelineRef.current.fromTo(divider,
        { left: "0%" },
        { left: "100%", duration: 0.6, ease: "power2.inOut" },
        0.1
      );
    }

    setTimeout(() => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.refresh();
      }
    }, 100);

    return () => {
      container.removeEventListener('touchmove', handleTouchMove);
    };

  }, { dependencies: [isMobile], scope: containerRef });

  if (!isFilled.image(slice.primary.before_image) || !isFilled.image(slice.primary.after_image)) {
    return (
      <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="min-h-screen flex items-center justify-center bg-gray-100 py-20" aria-label="Before and after images unavailable">
        <div className="text-center text-gray-600">
          <p className="text-lg">Before and after images are required</p>
          <p className="text-sm mt-2">Please add both images in Prismic</p>
        </div>
      </section>
    );
  }

  const primary = slice.primary as unknown as BeforeAfterPrimaryWithCaptions;
  const beforeTitle = primary.before_title;
  const beforeSubtitle = primary.before_subtitle;
  const afterTitle = primary.after_title;
  const afterSubtitle = primary.after_subtitle;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-scroll-trigger-id={uniqueId}
      className="bg-black overflow-hidden relative"
      style={{ height: sectionHeight, isolation: 'isolate' }}
      role="region"
      aria-label="Before and after comparison"
    >
      <div ref={overlayRef} className="absolute inset-0 bg-black z-50 pointer-events-none" style={{ opacity: 1 }} />
      <div className="w-full flex items-center justify-center" style={{ height: '100dvh' }}>
        <div ref={imageContainerRef} className="relative w-full h-full overflow-hidden">
          <div className="absolute inset-0">
            <PrismicNextImage field={slice.primary.after_image} alt={String(slice.primary.after_image.alt || "After image") as ''} className="w-full h-full object-cover" priority width={1920} height={1080} />
          </div>

          <div ref={afterImageRef} className="absolute inset-0">
            <PrismicNextImage field={slice.primary.before_image} alt={String(slice.primary.before_image.alt || "Before image") as ''} className="w-full h-full object-cover" priority width={1920} height={1080} />
          </div>

          <div
            ref={dividerRef}
            className="absolute top-0 bottom-0 w-[2px] bg-white z-30 pointer-events-none shadow-[0_0_8px_rgba(0,0,0,0.5)]"
            style={{ left: '0%', transform: 'translateX(-50%)' }}
          />

          <div ref={beforeIndicatorRef} className="absolute bottom-8 left-8 md:bottom-12 md:left-12 z-20 text-white drop-shadow-2xl space-y-2">
            {isFilled.richText((beforeSubtitle ?? ([] as RichTextField))) && (
              <RichText
                field={beforeSubtitle ?? ([] as RichTextField)}
                config={{
                  textColor: '#FFFFFF',
                  textAlign: 'text-left',
                  animated: false,
                  headingFont: 'font-averia-serif-libre',
                  bodyFont: 'font-averia-serif-libre',
                  maxWidth: '100%'
                }}
              />
            )}
            {isFilled.richText((beforeTitle ?? ([] as RichTextField))) && (
              <RichText
                field={beforeTitle ?? ([] as RichTextField)}
                config={{
                  textColor: '#FFFFFF',
                  textAlign: 'text-left',
                  animated: false,
                  headingFont: 'font-bamba-bold',
                  bodyFont: 'font-bamba-bold',
                  maxWidth: '100%'
                }}
              />
            )}
          </div>

          <div ref={afterIndicatorRef} className="absolute bottom-8 left-8 md:bottom-12 md:left-12 z-20 opacity-0 text-white drop-shadow-2xl space-y-2">
            {isFilled.richText((afterSubtitle ?? ([] as RichTextField))) && (
              <RichText
                field={afterSubtitle ?? ([] as RichTextField)}
                config={{
                  textColor: '#FFFFFF',
                  textAlign: 'text-left',
                  animated: false,
                  headingFont: 'font-averia-serif-libre',
                  bodyFont: 'font-averia-serif-libre',
                  maxWidth: '100%'
                }}
              />
            )}
            {isFilled.richText((afterTitle ?? ([] as RichTextField))) && (
              <RichText
                field={afterTitle ?? ([] as RichTextField)}
                config={{
                  textColor: '#FFFFFF',
                  textAlign: 'text-left',
                  animated: false,
                  headingFont: 'font-bamba-bold',
                  bodyFont: 'font-bamba-bold',
                  maxWidth: '100%'
                }}
              />
            )}
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/20 pointer-events-none" />
        </div>
      </div>

      <div className="absolute bottom-12 left-1/2 transform -translate-x-1/2 z-20">
        <div className="w-px h-16 bg-white/40" />
      </div>
    </section>
  );
};

export default BeforeAfter;