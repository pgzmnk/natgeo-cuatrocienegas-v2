'use client';

import { FC, useRef, useState, useEffect, useCallback } from "react";
import { Content, ImageField, RichTextField, LinkField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import RichText from "@/components/RichText";
import TransitionLink from "@/animations/TransitionLink";
import { getLocalizedSection } from '@/utils/documentType';
import { SimpleLocale } from '@/i18n';
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { SCROLL_PIN_CONFIG } from '@/utils/scrollPinning';

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export type HorizontalScrollProps = SliceComponentProps<Content.HorizontalScrollSlice>;

interface TimelineItem {
  article_link?: LinkField;
  year: string;
  year_subtitle: RichTextField;
  year_subtitle_alignment?: string;
  year_subtitle_font_family?: string;
  year_subtitle_font_weight?: string;
  description: RichTextField;
  description_alignment?: string;
  description_font_family?: string;
  description_font_weight?: string;
  image: ImageField;
}

const FONT_MAP = {
  switzer: 'font-switzer',
  bamba: 'font-bamba-bold',
  averia: 'font-averia-serif-libre',
  inter: 'font-inter'
} as const;

const WEIGHT_MAP = {
  normal: 'font-normal',
  bold: 'font-bold',
  light: 'font-light',
  medium: 'font-medium'
} as const;

const ALIGNMENT_MAP = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
} as const;

const ANIMATION_CONFIG = {
  SLIDE_DURATION: 0.55,
  FADE_IN_DURATION: SCROLL_PIN_CONFIG.FADE_IN_DURATION,
  FADE_OUT_DURATION: SCROLL_PIN_CONFIG.FADE_OUT_DURATION,
  FADE_IN_DELAY: 0.05,
  EASE: "cubic-bezier(.74,.35,0,.97)" as const,
  LINE_EASE: "cubic-bezier(0.33, 0, 0.67, 1)" as const,
} as const;

const INTERACTION_CONFIG = {
  WHEEL_THRESHOLD: 10,
  WHEEL_COOLDOWN_MS: 100,
  SWIPE_THRESHOLD: 30,
} as const;

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const slidesContainerRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const lineContainerRef = useRef<HTMLDivElement>(null);
  const mobileIndicatorItemsRef = useRef<HTMLDivElement>(null);
  const desktopIndicatorRef = useRef<HTMLDivElement>(null);
  const [activeYearIndex, setActiveYearIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const currentSlideRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const lastWheelTimeRef = useRef(0);
  const lastExitSlideRef = useRef(0);
  const gotoSlideRef = useRef<((index: number, immediate?: boolean) => void) | null>(null);
  const edgeSwipeCountRef = useRef(0);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  // Unique ID for this instance to avoid ScrollTrigger conflicts
  const uniqueId = useRef(`horizontal-scroll-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

  const timeline = slice.primary.timeline as TimelineItem[] | undefined;

  // Calculate section height for pinSpacing: false pattern (matches Vue)
  const sectionHeight = timeline?.length ? `${(timeline.length + 1) * 100}vh` : '100vh';

  useEffect(() => {
    let lastWidth = window.innerWidth;

    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const widthChanged = currentWidth !== lastWidth;
      const mobile = currentWidth < 1024;
      setIsMobile(mobile);

      if (widthChanged) {
        lastWidth = currentWidth;
        // Only refresh THIS instance, not all ScrollTriggers (matches Vue pattern)
        if (scrollTriggerRef.current) {
          scrollTriggerRef.current.refresh();
        }
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const updateIndicator = useCallback((items: NodeListOf<Element>, progress: number, isMobile: boolean) => {
    if (!items?.length) return;

    items.forEach((item, index) => {
      const distance = progress - index;
      const absDistance = Math.abs(distance);
      const t = Math.max(0, 1 - absDistance);

      // Clean opacity calculation - only for indicators, not slides
      const opacity = index === Math.round(progress) ? 1 :
        absDistance <= 1 ? 0.7 : 0.4;
      const scale = 0.5 + t * 0.5 * (distance < 0 ? 0.96 : 1);
      const y = isMobile ? 0 : absDistance * 3;
      const weight = 400 + t * 300;
      const spacing = t * 0.02;

      gsap.to(item, {
        opacity,
        scale,
        y,
        duration: 0.3,
        ease: "cubic-bezier(0.25, 0.1, 0.25, 1)",
        overwrite: true,
        force3D: true
      });

      const textElement = item.querySelector('span');
      if (textElement) {
        gsap.to(textElement, {
          fontWeight: weight,
          letterSpacing: `${spacing}em`,
          duration: 0.25,
          ease: "power1.out",
          overwrite: true
        });
      }
    });
  }, []);

  useGSAP(() => {
    if (!timeline?.length) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const slidesContainer = slidesContainerRef.current;
    const line = lineRef.current;
    const lineContainer = lineContainerRef.current;
    const mobileIndicatorItems = mobileIndicatorItemsRef.current;
    const desktopIndicator = desktopIndicatorRef.current;

    if (!container || !inner || !slidesContainer || !line || !lineContainer) return;

    const slidesCount = timeline.length;

    const updateVisuals = (slideIndex: number) => {
      const indicatorProgress = Math.max(0, Math.min(timeline.length - 1, slideIndex));

      if (mobileIndicatorItems && window.innerWidth < 1024) {
        updateIndicator(mobileIndicatorItems.querySelectorAll('[data-mobile-year-item]'), indicatorProgress, true);
      }
      if (desktopIndicator && window.innerWidth >= 1024) {
        updateIndicator(desktopIndicator.querySelectorAll('[data-desktop-year-item]'), indicatorProgress, false);
      }

      const lineProgress = Math.max(0, Math.min(1, slideIndex / (timeline.length - 1)));
      gsap.to(line, {
        scaleX: lineProgress,
        duration: ANIMATION_CONFIG.FADE_IN_DURATION,
        ease: ANIMATION_CONFIG.LINE_EASE,
        overwrite: true
      });

      const currentIdx = Math.round(indicatorProgress);
      if (currentIdx !== activeYearIndex && currentIdx >= 0 && currentIdx < timeline.length) {
        setActiveYearIndex(currentIdx);
      }
    };

    const initializeComponent = () => {
      // Initialize without container visibility toggle (matches Vue pattern - simpler)
      gsap.set(slidesContainer, { x: 0, opacity: 1 });
      gsap.set(inner, { opacity: 0 });
      gsap.set([lineContainer, mobileIndicatorItems, desktopIndicator].filter(Boolean), { opacity: 0 });
      gsap.set(line, { scaleX: 0 });

      // Ensure all slides are at full opacity
      const slides = slidesContainer.querySelectorAll('[data-slide]');
      gsap.set(slides, { opacity: 1 });

      currentSlideRef.current = 0;
      isAnimatingRef.current = false;
      lastExitSlideRef.current = 0;
      updateVisuals(0);
    };

    const gotoSlide = (index: number, immediate = false) => {
      if (isAnimatingRef.current && !immediate) return;

      const targetIndex = Math.max(0, Math.min(slidesCount - 1, index));
      if (targetIndex === currentSlideRef.current) return;

      isAnimatingRef.current = true;
      currentSlideRef.current = targetIndex;

      // Update visuals once for the target
      updateVisuals(targetIndex);

      gsap.to(slidesContainer, {
        x: -targetIndex * window.innerWidth,
        duration: immediate ? 0.3 : ANIMATION_CONFIG.SLIDE_DURATION,
        ease: ANIMATION_CONFIG.EASE,
        overwrite: true,
        onComplete: () => {
          isAnimatingRef.current = false;
        }
      });
    };

    gotoSlideRef.current = gotoSlide;

    const jumpToSlide = (index: number) => {
      currentSlideRef.current = index;
      gsap.set(slidesContainer, { x: -index * window.innerWidth });
      gsap.set(line, { scaleX: index === 0 ? 0 : index / (slidesCount - 1) });
      updateVisuals(index);
    };

    let currentAnimation: gsap.core.Tween | null = null;

    const animateContent = (show: boolean, onComplete?: () => void) => {
      const targets = [inner, lineContainer, mobileIndicatorItems, desktopIndicator].filter(Boolean);

      if (currentAnimation) currentAnimation.kill();

      // Simplified animation without container visibility toggle (matches Vue pattern)
      currentAnimation = gsap.to(targets, {
        opacity: show ? 1 : 0,
        duration: show ? ANIMATION_CONFIG.FADE_IN_DURATION : ANIMATION_CONFIG.FADE_OUT_DURATION,
        delay: show ? ANIMATION_CONFIG.FADE_IN_DELAY : 0,
        ease: 'power2.' + (show ? 'out' : 'in'),
        overwrite: true,
        onComplete
      });
    };

    const showContent = () => animateContent(true);
    const hideContent = (onComplete?: () => void) => animateContent(false, onComplete);

    initializeComponent();

    // Cleanup existing ScrollTrigger for THIS instance only (matches Vue pattern)
    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    // Create ScrollTrigger with Vue pattern: unique ID, pinSpacing: false, end: "bottom bottom"
    const st = ScrollTrigger.create({
      id: uniqueId.current,
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      pin: inner,
      pinSpacing: false,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      scrub: false,

      onEnter: () => {
        jumpToSlide(lastExitSlideRef.current || 0);
        showContent();
      },

      onLeave: () => {
        lastExitSlideRef.current = currentSlideRef.current;
        hideContent();
      },

      onEnterBack: () => {
        jumpToSlide(lastExitSlideRef.current >= slidesCount - 1 ? slidesCount - 1 : lastExitSlideRef.current);
        showContent();
      },

      onLeaveBack: () => {
        lastExitSlideRef.current = currentSlideRef.current;
        hideContent();
      }
    });

    // Store reference for instance-specific refresh
    scrollTriggerRef.current = st;

    // Check if already in viewport (matches Vue pattern)
    if (st.isActive) {
      jumpToSlide(0);
      showContent();
    }

    // Single refresh for THIS instance only after setup (matches Vue pattern)
    setTimeout(() => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.refresh();
      }
    }, 100);

    const exitBoundary = (direction: number) => {
      if (isAnimatingRef.current) return;

      lastExitSlideRef.current = direction > 0 ? slidesCount - 1 : 0;
      isAnimatingRef.current = true;

      hideContent(() => {
        const element = st.trigger || container;
        const rect = element.getBoundingClientRect();
        const targetScroll = rect.top + window.scrollY +
          (direction > 0 ? (slidesCount + 1) : -1) * window.innerHeight;

        window.scrollTo({ top: targetScroll, behavior: 'smooth' });

        setTimeout(() => {
          isAnimatingRef.current = false;
        }, 800);
      });
    };

    const handleNavigation = (direction: number) => {
      const targetSlide = currentSlideRef.current + direction;

      if (targetSlide >= slidesCount) exitBoundary(1);
      else if (targetSlide < 0) exitBoundary(-1);
      else gotoSlide(targetSlide);
    };

    const handleWheel = (e: WheelEvent) => {
      if (!st.isActive) return;

      e.preventDefault();
      e.stopPropagation();

      if (Math.abs(e.deltaY) < INTERACTION_CONFIG.WHEEL_THRESHOLD) return;

      const now = Date.now();
      if (isAnimatingRef.current) {
        lastWheelTimeRef.current = now;
        return;
      }

      if (now - lastWheelTimeRef.current < INTERACTION_CONFIG.WHEEL_COOLDOWN_MS) {
        return;
      }

      lastWheelTimeRef.current = now;
      const direction = e.deltaY > 0 ? 1 : -1;
      handleNavigation(direction);
    };

    let touchStartY = 0;
    let touchStartX = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!st.isActive) return;
      e.preventDefault();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!st.isActive || isAnimatingRef.current) return;

      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStartY - touchEndY;
      const deltaX = touchStartX - touchEndX;

      const threshold = INTERACTION_CONFIG.SWIPE_THRESHOLD;

      // Always navigate horizontally, regardless of swipe direction
      if (Math.abs(deltaY) > threshold || Math.abs(deltaX) > threshold) {
        // Use the larger delta to determine direction
        const primaryDelta = Math.abs(deltaY) > Math.abs(deltaX) ? deltaY : deltaX;
        const direction = primaryDelta > 0 ? 1 : -1;
        const targetSlide = currentSlideRef.current + direction;

        // Check if at edge
        const atEdge = (targetSlide >= slidesCount && direction > 0) || (targetSlide < 0 && direction < 0);

        if (atEdge) {
          // Require 2 swipes at edge before exiting
          edgeSwipeCountRef.current += 1;
          if (edgeSwipeCountRef.current >= 2) {
            edgeSwipeCountRef.current = 0;
            if (direction > 0) exitBoundary(1);
            else exitBoundary(-1);
          }
        } else {
          // Reset counter when not at edge
          edgeSwipeCountRef.current = 0;
          if (targetSlide >= 0 && targetSlide < slidesCount) {
            gotoSlide(targetSlide);
          }
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!st.isActive || isAnimatingRef.current) return;

      const keyMap: Record<string, number> = {
        'ArrowDown': 1,
        'PageDown': 1,
        'ArrowUp': -1,
        'PageUp': -1,
        'ArrowRight': 1,
        'ArrowLeft': -1,
      };

      const direction = keyMap[e.key];
      if (!direction) return;

      e.preventDefault();

      if (e.key.includes('Arrow')) {
        const targetSlide = currentSlideRef.current + direction;
        if (targetSlide >= 0 && targetSlide < slidesCount) gotoSlide(targetSlide);
      } else {
        handleNavigation(direction);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (currentAnimation) currentAnimation.kill();
      st.kill();

      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
    };

  }, { dependencies: [timeline, isMobile, updateIndicator], scope: containerRef, revertOnUpdate: true });

  if (!timeline?.length) {
    return null;
  }

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-black"
      data-scroll-trigger-id={uniqueId.current}
      style={{ height: sectionHeight, isolation: 'isolate' }}
    >
      <div ref={innerRef} className="relative w-full h-screen overflow-hidden">
        <div ref={mobileIndicatorItemsRef} className="fixed top-16 sm:top-20 md:top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none lg:hidden flex flex-row items-center justify-center gap-2 sm:gap-3 md:gap-4 opacity-0 px-2">
          {timeline.map((item, index) => (
            <div key={index} data-mobile-year-item data-year-index={index} className="relative flex items-center justify-center origin-center flex-shrink-0">
              <span className="block font-bold text-white tracking-wide whitespace-nowrap text-center text-[11px] sm:text-xs md:text-sm shadow-text tabular-nums will-change-transform">
                {item.year}
              </span>
            </div>
          ))}
        </div>

        <div ref={desktopIndicatorRef} className="hidden lg:block fixed left-6 xl:left-10 2xl:left-12 top-24 xl:top-26 z-30 select-none opacity-0">
          <div className="flex flex-col gap-2 lg:gap-3">
            {timeline.map((item, index) => (
              <div key={index} data-desktop-year-item data-year-index={index} onClick={() => gotoSlideRef.current?.(index)} className="relative origin-left cursor-pointer pointer-events-auto transition-opacity hover:opacity-70">
                <span className="block font-bold text-white tracking-wider whitespace-nowrap text-base lg:text-lg xl:text-xl shadow-text tabular-nums will-change-transform">
                  {item.year}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div ref={lineContainerRef} className="absolute top-1/2 left-0 w-full h-px transform -translate-y-1/2 z-0 hidden sm:block pointer-events-none opacity-0">
          <div className="absolute inset-0 bg-white/30" />
          <div ref={lineRef} className="relative h-full bg-white origin-left scale-x-0" />
        </div>

        <div ref={slidesContainerRef} className="flex h-full relative z-10" style={{ width: `${timeline.length * 100}vw` }}>
          {timeline.map((item, index) => {
            const subtitleAlignment = ALIGNMENT_MAP[item.year_subtitle_alignment as keyof typeof ALIGNMENT_MAP] || 'text-center';
            const subtitleFont = FONT_MAP[item.year_subtitle_font_family as keyof typeof FONT_MAP] || 'font-switzer';
            const subtitleWeight = WEIGHT_MAP[item.year_subtitle_font_weight as keyof typeof WEIGHT_MAP] || 'font-medium';

            const descAlignment = ALIGNMENT_MAP[item.description_alignment as keyof typeof ALIGNMENT_MAP] || 'text-center';
            const descFont = FONT_MAP[item.description_font_family as keyof typeof FONT_MAP] || 'font-inter';
            const descWeight = WEIGHT_MAP[item.description_font_weight as keyof typeof WEIGHT_MAP] || 'font-normal';

            const hasLink = isFilled.link(item.article_link);
            let linkUrl: string | null = null;

            if (hasLink && item.article_link) {
              if ('uid' in item.article_link && item.article_link.uid && 'lang' in item.article_link && item.article_link.lang) {
                const locale = item.article_link.lang.split('-')[0] as SimpleLocale;
                const section = getLocalizedSection('articles', locale);
                linkUrl = `/${locale}/${section}/${item.article_link.uid}`;
              } else if ('url' in item.article_link && item.article_link.url) {
                linkUrl = item.article_link.url;
              }
            }

            const content = (
              <div className="w-full flex flex-col lg:flex-row items-end justify-start gap-8 lg:gap-16">
                <div className="w-full lg:w-auto lg:min-w-[350px] lg:max-w-[500px] order-2 lg:order-1">
                  <div className={`mb-6 ${subtitleFont} ${subtitleWeight}`}>
                    <RichText
                      field={item.year_subtitle}
                      config={{
                        textColor: '#ffffff',
                        textAlign: subtitleAlignment,
                        animated: false,
                        maxWidth: '100%'
                      }}
                    />
                  </div>

                  <div className={`${descFont} ${descWeight}`}>
                    <RichText
                      field={item.description}
                      config={{
                        textColor: 'rgba(255, 255, 255, 0.9)',
                        textAlign: descAlignment,
                        animated: false,
                        maxWidth: '100%'
                      }}
                    />
                  </div>
                </div>

                {item.image?.url && (
                  <div className="relative flex-shrink-0 flex items-center justify-center order-1 lg:order-2" style={{ height: '60vh', maxHeight: '60vh', width: 'auto' }}>
                    <PrismicNextImage field={item.image} width={800} height={600} className="h-full w-auto object-contain" sizes="(max-width: 640px) 80vw, (max-width: 1024px) 45vw, 500px" priority={index === 0} fallbackAlt="" />
                  </div>
                )}
              </div>
            );

            return (
              <div key={index} className="relative w-screen h-full flex items-end justify-start px-4 sm:px-6 md:px-8 lg:px-16 pb-12 lg:pb-16 opacity-100" data-slide={index} style={{ opacity: 1 }}>
                {hasLink && linkUrl ? (
                  <TransitionLink href={linkUrl} className="w-full transition-opacity hover:opacity-80">
                    {content}
                  </TransitionLink>
                ) : (
                  content
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HorizontalScroll;