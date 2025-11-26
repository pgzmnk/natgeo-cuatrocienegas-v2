"use client";

import { FC, useRef, useState, useEffect } from "react";
import { Content, RichTextField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isFilled } from "@prismicio/client";
import RichText from '@/components/RichText';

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

const BeforeAfter: FC<BeforeAfterProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const afterImageRef = useRef<HTMLDivElement>(null);
  const beforeIndicatorRef = useRef<HTMLDivElement>(null);
  const afterIndicatorRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // Unique ID for this instance to avoid ScrollTrigger conflicts (matches Vue pattern)
  const uniqueId = useRef(`before-after-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

  // Track mobile state for responsive behavior (matches Vue pattern)
  const [isMobileView, setIsMobileView] = useState(false);

  useEffect(() => {
    setIsMobileView(window.innerWidth < 768);

    let lastWidth = window.innerWidth;

    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const widthChanged = currentWidth !== lastWidth;

      if (widthChanged) {
        lastWidth = currentWidth;
        setIsMobileView(currentWidth < 768);
        // Only refresh THIS instance, not all ScrollTriggers (matches Vue pattern)
        if (scrollTriggerRef.current) {
          scrollTriggerRef.current.refresh();
        }
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Calculate section height based on device (matches Vue pattern)
  const sectionHeight = isMobileView ? '100vh' : '500vh';

  useGSAP(() => {
    if (!containerRef.current || !imageContainerRef.current || !afterImageRef.current || !beforeIndicatorRef.current || !afterIndicatorRef.current) return;

    const container = containerRef.current;
    const imageContainer = imageContainerRef.current;
    const afterImage = afterImageRef.current;
    const beforeIndicator = beforeIndicatorRef.current;
    const afterIndicator = afterIndicatorRef.current;

    // Cleanup existing instances for THIS component only (matches Vue pattern)
    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }
    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const isMobile = window.innerWidth < 768;

    // Touch prevention (matches Vue pattern)
    const handleTouchMove = (e: TouchEvent) => {
      if (!isMobile) e.preventDefault();
    };

    container.addEventListener('touchmove', handleTouchMove, { passive: false });

    // Reset initial states (matches Vue pattern)
    gsap.set(imageContainer, { opacity: 0 });
    gsap.set(afterImage, { clipPath: "inset(0 0 0 0)" });
    gsap.set(beforeIndicator, { opacity: 1 });
    gsap.set(afterIndicator, { opacity: 0 });
    gsap.set(container, { opacity: 1 });

    // Create timeline with ScrollTrigger - Vue pattern: different behavior for mobile
    timelineRef.current = gsap.timeline({
      scrollTrigger: {
        id: uniqueId.current,
        trigger: container,
        start: isMobile ? "top 80%" : "top top",
        end: isMobile ? "bottom 20%" : "bottom bottom",
        scrub: isMobile ? 0.3 : 0.5,
        pin: isMobile ? false : imageContainer,  // No pin on mobile (matches Vue)
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        fastScrollEnd: true,
      },
    });

    scrollTriggerRef.current = timelineRef.current.scrollTrigger as ScrollTrigger;

    // Animation sequence (matches Vue)
    timelineRef.current
      .fromTo(imageContainer,
        { opacity: 0 },
        { opacity: 1, duration: 0.3, ease: "back.out(1.7)" }
      )
      .fromTo(afterImage,
        { clipPath: "inset(0 0 0 0)" },
        { clipPath: "inset(0 0 0 100%)", duration: 0.4, ease: "power2.inOut" },
        0.3
      )
      .to(beforeIndicator,
        { opacity: 0, duration: 0.15, ease: "power2.out" },
        0.45
      )
      .to(afterIndicator,
        { opacity: 1, duration: 0.15, ease: "power2.out" },
        0.6
      )
      .to(container,
        { opacity: 0, duration: 0.3, ease: "power2.in" },
        0.8
      );

    // Single refresh for THIS instance only after setup (matches Vue pattern)
    setTimeout(() => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.refresh();
      }
    }, 100);

    return () => {
      container.removeEventListener('touchmove', handleTouchMove);
    };

  }, { dependencies: [isMobileView], scope: containerRef });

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
      data-scroll-trigger-id={uniqueId.current}
      className="bg-black overflow-hidden relative"
      style={{ height: sectionHeight, isolation: 'isolate' }}
      role="region"
      aria-label="Before and after comparison"
    >
      <div className="w-full h-screen flex items-center justify-center">
        <div ref={imageContainerRef} className="relative w-full h-full overflow-hidden">
          <div className="absolute inset-0">
            <PrismicNextImage field={slice.primary.after_image} alt={String(slice.primary.after_image.alt || "After image") as ''} className="w-full h-full object-cover" priority width={1920} height={1080} />
          </div>

          <div ref={afterImageRef} className="absolute inset-0">
            <PrismicNextImage field={slice.primary.before_image} alt={String(slice.primary.before_image.alt || "Before image") as ''} className="w-full h-full object-cover" priority width={1920} height={1080} />
          </div>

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