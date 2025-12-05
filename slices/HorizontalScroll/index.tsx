'use client';

import { FC, useRef, useState, useCallback, useId, useEffect } from "react";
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
import useWindowSize from '@/hooks/useWindowSize';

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

const ANIMATION = {
  SLIDE_DURATION: 0.55,
  FADE_IN_DURATION: SCROLL_PIN_CONFIG.FADE_IN_DURATION,
  FADE_OUT_DURATION: SCROLL_PIN_CONFIG.FADE_OUT_DURATION,
  FADE_IN_DELAY: 0.05,
  EASE: "cubic-bezier(.74,.35,0,.97)",
  LINE_EASE: "cubic-bezier(0.33, 0, 0.67, 1)",
  SECTION_FADE_DURATION: 0.8,
};

const INTERACTION = {
  WHEEL_THRESHOLD: 10,
  WHEEL_COOLDOWN_MS: 100,
  SWIPE_THRESHOLD: 30,
};

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const slidesContainerRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const lineContainerRef = useRef<HTMLDivElement>(null);
  const mobileIndicatorItemsRef = useRef<HTMLDivElement>(null);
  const desktopIndicatorRef = useRef<HTMLDivElement>(null);
  const [activeYearIndex, setActiveYearIndex] = useState(0);
  const currentSlideRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const lastWheelTimeRef = useRef(0);
  const gotoSlideRef = useRef<((index: number, immediate?: boolean) => void) | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  const uniqueId = useId();
  const { windowWidth, isTablet } = useWindowSize();
  const isMobile = windowWidth < 768;

  // Initialization delay to allow browser to settle (like Sequence's async loading)
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    const timer = requestAnimationFrame(() => {
      setIsReady(true);
    });
    return () => cancelAnimationFrame(timer);
  }, []);

  const timeline = slice.primary.timeline as TimelineItem[] | undefined;
  // 200vh provides 100vh content + 100vh scroll buffer for ScrollTrigger pin to work
  const sectionHeight = '200vh';

  const updateIndicator = useCallback((items: NodeListOf<Element>, progress: number, isMobileIndicator: boolean) => {
    if (!items?.length) return;

    items.forEach((item, index) => {
      const distance = progress - index;
      const absDistance = Math.abs(distance);
      const t = Math.max(0, 1 - absDistance);
      const opacity = index === Math.round(progress) ? 1 : absDistance <= 1 ? 0.7 : 0.4;
      const scale = 0.5 + t * 0.5 * (distance < 0 ? 0.96 : 1);
      const y = isMobileIndicator ? 0 : absDistance * 3;
      const weight = 400 + t * 300;
      const spacing = t * 0.02;

      gsap.to(item, { opacity, scale, y, duration: 0.3, ease: "power2.out", overwrite: true, force3D: true });

      const textElement = item.querySelector('span');
      if (textElement) {
        gsap.to(textElement, { fontWeight: weight, letterSpacing: `${spacing}em`, duration: 0.25, ease: "power1.out", overwrite: true });
      }
    });
  }, []);

  useGSAP(() => {
    if (!isReady || !timeline?.length) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const slidesContainer = slidesContainerRef.current;
    const line = lineRef.current;
    const lineContainer = lineContainerRef.current;
    const mobileIndicatorItems = mobileIndicatorItemsRef.current;
    const desktopIndicator = desktopIndicatorRef.current;

    if (!container || !inner || !slidesContainer || !line || !lineContainer) return;

    const slidesCount = timeline.length;
    // Virtual sections: real slides + 1 fade-out section at end
    const totalSections = slidesCount + 1;
    const FADE_OUT_INDEX = slidesCount; // Virtual fade-out section index

    let currentIndex = -1;
    let isAnimating = false;
    let isPinned = false;
    let lastWheelTime = 0;
    let touchStartY = 0;
    let touchStartX = 0;
    let currentTimeline: gsap.core.Timeline | null = null;

    const updateVisuals = (slideIndex: number) => {
      // Clamp to real slides for visual updates
      const clampedIndex = Math.max(0, Math.min(slidesCount - 1, slideIndex));

      if (mobileIndicatorItems && window.innerWidth < 1024) {
        updateIndicator(mobileIndicatorItems.querySelectorAll('[data-mobile-year-item]'), clampedIndex, true);
      }
      if (desktopIndicator && window.innerWidth >= 1024) {
        updateIndicator(desktopIndicator.querySelectorAll('[data-desktop-year-item]'), clampedIndex, false);
      }

      const lineProgress = Math.max(0, Math.min(1, clampedIndex / (slidesCount - 1)));
      gsap.to(line, { scaleX: lineProgress, duration: ANIMATION.FADE_IN_DURATION, ease: ANIMATION.LINE_EASE, overwrite: true });

      if (clampedIndex !== activeYearIndex && clampedIndex >= 0 && clampedIndex < slidesCount) {
        setActiveYearIndex(clampedIndex);
      }
    };

    // Initial state
    gsap.set(slidesContainer, { x: 0, opacity: 1 });
    gsap.set(inner, { opacity: 1 });
    gsap.set([lineContainer, mobileIndicatorItems, desktopIndicator].filter(Boolean), { opacity: 0 });
    gsap.set(line, { scaleX: 0 });
    currentSlideRef.current = 0;
    isAnimatingRef.current = false;
    updateVisuals(0);

    const jumpToSlide = (index: number) => {
      const clampedIndex = Math.min(index, slidesCount - 1);
      currentSlideRef.current = clampedIndex;
      currentIndex = index;
      gsap.set(slidesContainer, { x: -clampedIndex * window.innerWidth });
      gsap.set(line, { scaleX: clampedIndex === 0 ? 0 : clampedIndex / (slidesCount - 1) });
      updateVisuals(clampedIndex);
    };

    const showContent = () => {
      gsap.set(inner, { opacity: 1 });
      gsap.set(slidesContainer, { opacity: 1 });

      const uiTargets = [lineContainer, mobileIndicatorItems, desktopIndicator].filter(Boolean);
      gsap.to(uiTargets, {
        opacity: 1,
        duration: ANIMATION.FADE_IN_DURATION,
        delay: ANIMATION.FADE_IN_DELAY,
        ease: 'power2.out',
        overwrite: true
      });
    };

    // Navigate function similar to Sequence pattern
    const navigate = (targetIndex: number) => {
      if (isAnimating || targetIndex === currentIndex) return;

      const clampedIndex = Math.max(0, Math.min(totalSections - 1, targetIndex));
      if (clampedIndex === currentIndex) return;

      if (currentTimeline) {
        currentTimeline.kill();
        currentTimeline = null;
      }

      isAnimating = true;
      isAnimatingRef.current = true;
      const previousIndex = currentIndex;
      currentIndex = clampedIndex;

      const isFadeOut = clampedIndex === FADE_OUT_INDEX;
      const wasInFadeOut = previousIndex === FADE_OUT_INDEX;
      const direction = clampedIndex > previousIndex ? 1 : -1;

      const tl = gsap.timeline({
        onComplete: () => {
          isAnimating = false;
          isAnimatingRef.current = false;
          currentTimeline = null;
        }
      });

      currentTimeline = tl;

      // Coming back from fade out
      if (wasInFadeOut && !isFadeOut) {
        gsap.set(inner, { opacity: 1 });
        gsap.set(slidesContainer, { opacity: 1 });
      }

      // Going to fade out section
      if (isFadeOut) {
        // Fade out UI elements first
        const uiTargets = [lineContainer, mobileIndicatorItems, desktopIndicator].filter(Boolean);
        tl.to(uiTargets, {
          opacity: 0,
          duration: ANIMATION.FADE_OUT_DURATION,
          ease: 'power2.in'
        }, 0);

        // Fade out slides
        tl.to(slidesContainer, {
          opacity: 0,
          duration: ANIMATION.FADE_OUT_DURATION,
          ease: 'power2.in'
        }, 0);

        // Then fade out the entire section
        tl.to(inner, {
          opacity: 0,
          duration: ANIMATION.SECTION_FADE_DURATION,
          ease: 'power2.in',
          onComplete: () => {
            isPinned = false;
            // Reset touch-action to allow native scroll after fade-out
            container.style.touchAction = '';
          }
        }, ANIMATION.FADE_OUT_DURATION * 0.5);

        return;
      }

      // Normal slide navigation
      const targetSlideIndex = Math.min(clampedIndex, slidesCount - 1);
      currentSlideRef.current = targetSlideIndex;
      updateVisuals(targetSlideIndex);

      tl.to(slidesContainer, {
        x: -targetSlideIndex * window.innerWidth,
        duration: ANIMATION.SLIDE_DURATION,
        ease: ANIMATION.EASE,
        overwrite: true
      }, 0);
    };

    gotoSlideRef.current = (index: number) => navigate(index);

    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const st = ScrollTrigger.create({
      id: uniqueId,
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      pin: inner,
      pinSpacing: false,
      scrub: false,
      anticipatePin: 1,
      fastScrollEnd: true,
      invalidateOnRefresh: true,
      onToggle: (self) => {
        isPinned = self.isActive;
        // Set touch-action on BOTH container and inner (pinned element)
        container.style.touchAction = self.isActive ? 'none' : '';
        inner.style.touchAction = self.isActive ? 'none' : '';
      },
      onEnter: () => {
        isPinned = true;
        container.style.touchAction = 'none';
        inner.style.touchAction = 'none';
        if (currentTimeline) {
          currentTimeline.kill();
          currentTimeline = null;
        }
        currentIndex = -1;
        isAnimating = false;
        isAnimatingRef.current = false;
        readyToExit = false;
        gsap.set(inner, { opacity: 1 });
        gsap.set(slidesContainer, { opacity: 1 });
        jumpToSlide(0);
        showContent();
        requestAnimationFrame(() => {
          if (currentIndex === -1 && isPinned) {
            currentIndex = 0;
          }
        });
      },
      onEnterBack: () => {
        isPinned = true;
        container.style.touchAction = 'none';
        inner.style.touchAction = 'none';
        if (currentTimeline) {
          currentTimeline.kill();
          currentTimeline = null;
        }
        currentIndex = -1;
        isAnimating = false;
        isAnimatingRef.current = false;
        readyToExit = false;
        gsap.set(inner, { opacity: 1 });
        gsap.set(slidesContainer, { opacity: 1 });
        jumpToSlide(slidesCount - 1);
        showContent();
        requestAnimationFrame(() => {
          if (isPinned) {
            currentIndex = slidesCount - 1;
          }
        });
      },
      onLeave: () => {
        isPinned = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
      },
      onLeaveBack: () => {
        isPinned = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
        gsap.set(inner, { opacity: 1 });
      }
    });

    scrollTriggerRef.current = st;

    if (st.isActive) {
      isPinned = true;
      container.style.touchAction = 'none';
      inner.style.touchAction = 'none';
      gsap.set(inner, { opacity: 1 });
      jumpToSlide(0);
      showContent();
      currentIndex = 0;
    }

    setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 100);

    // WINDOW-level wheel handler with CAPTURE phase to intercept before Lenis
    const handleWheel = (e: WheelEvent) => {
      if (!isPinned) return;

      const scrollingDown = e.deltaY > 0;
      const atFirstSection = currentIndex <= 0;
      const atLastRealSlide = currentIndex >= slidesCount - 1;
      const inFadeOut = currentIndex === FADE_OUT_INDEX;

      if (Math.abs(e.deltaY) < INTERACTION.WHEEL_THRESHOLD) return;

      // At first slide scrolling up - let Lenis handle natural scroll
      if (!scrollingDown && atFirstSection) return;

      // In fade out section scrolling down - let Lenis handle natural scroll to exit
      if (scrollingDown && inFadeOut) return;

      // Intercept event BEFORE Lenis processes it
      e.preventDefault();
      e.stopImmediatePropagation();

      const now = Date.now();
      if (isAnimating || now - lastWheelTime < INTERACTION.WHEEL_COOLDOWN_MS) {
        return;
      }

      lastWheelTime = now;

      // At last real slide scrolling down - go to fade out section
      if (atLastRealSlide && scrollingDown && currentIndex === slidesCount - 1) {
        navigate(FADE_OUT_INDEX);
        return;
      }

      const direction = scrollingDown ? 1 : -1;
      navigate(currentIndex + direction);
    };

    // Track if section fade-out is complete and ready to exit
    let readyToExit = false;

    const handleTouchStart = (e: TouchEvent) => {
      // Always capture touch position, even if not pinned yet
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPinned) return;

      const deltaY = touchStartY - e.touches[0].clientY;
      const swipingDown = deltaY > 0;
      const swipingUp = deltaY < 0;

      const atFirstSection = currentIndex <= 0;
      const inFadeOut = currentIndex === FADE_OUT_INDEX;

      // Allow exit at boundaries
      if ((atFirstSection && swipingUp) || (inFadeOut && readyToExit && swipingDown)) return;

      // Intercept before Lenis
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isPinned || isAnimating) return;

      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStartY - touchEndY;
      const deltaX = touchStartX - touchEndX;
      const swipingDown = deltaY > 0;
      const swipingUp = deltaY < 0;

      const atFirstSection = currentIndex <= 0;
      const inFadeOut = currentIndex === FADE_OUT_INDEX;

      // At first slide swiping up - allow exit (don't navigate)
      if (atFirstSection && swipingUp && Math.abs(deltaY) > INTERACTION.SWIPE_THRESHOLD) {
        container.style.touchAction = '';
        return;
      }

      // In fade-out and ready - allow exit
      if (inFadeOut && readyToExit && swipingDown) {
        return;
      }

      // HorizontalScroll: accept both vertical and horizontal swipes
      const isVerticalSwipe = Math.abs(deltaY) > Math.abs(deltaX);
      const swipeThresholdMet = isVerticalSwipe
        ? Math.abs(deltaY) > INTERACTION.SWIPE_THRESHOLD
        : Math.abs(deltaX) > INTERACTION.SWIPE_THRESHOLD;

      if (swipeThresholdMet) {
        // Use the dominant direction for navigation
        const primaryDelta = isVerticalSwipe ? deltaY : deltaX;
        const direction = primaryDelta > 0 ? 1 : -1;
        const targetIndex = currentIndex + direction;

        // Don't navigate past boundaries
        if (targetIndex < 0) return;
        if (targetIndex > FADE_OUT_INDEX) return;

        // At last real slide going forward - go to fade out
        if (direction > 0 && currentIndex === slidesCount - 1) {
          navigate(FADE_OUT_INDEX);
          // Set ready to exit after fade-out animation
          setTimeout(() => { readyToExit = true; }, (ANIMATION.FADE_OUT_DURATION + ANIMATION.SECTION_FADE_DURATION) * 1000);
          return;
        }

        navigate(targetIndex);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPinned || isAnimating) return;

      const keyMap: Record<string, number> = {
        'ArrowDown': 1, 'PageDown': 1, 'ArrowUp': -1, 'PageUp': -1, 'ArrowRight': 1, 'ArrowLeft': -1,
      };

      const direction = keyMap[e.key];
      if (!direction) return;

      const targetIndex = currentIndex + direction;

      // At first section going up - allow native behavior
      if (direction < 0 && currentIndex <= 0) return;

      // In fade out going down - allow native behavior
      if (direction > 0 && currentIndex === FADE_OUT_INDEX) return;

      e.preventDefault();

      // At last real slide going down - go to fade out
      if (direction > 0 && currentIndex === slidesCount - 1) {
        navigate(FADE_OUT_INDEX);
        return;
      }

      if (targetIndex >= 0 && targetIndex < totalSections) {
        navigate(targetIndex);
      }
    };

    // WINDOW-level handlers with CAPTURE to intercept before Lenis
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true, capture: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      st.kill();
      container.style.touchAction = '';
      inner.style.touchAction = '';
      window.removeEventListener('wheel', handleWheel, { capture: true });
      window.removeEventListener('touchstart', handleTouchStart, { capture: true });
      window.removeEventListener('touchmove', handleTouchMove, { capture: true });
      window.removeEventListener('touchend', handleTouchEnd, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, { dependencies: [isReady, timeline, updateIndicator, isMobile], scope: containerRef });

  if (!timeline?.length) return null;

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-black"
      data-scroll-trigger-id={uniqueId}
      data-slice-type={slice.slice_type}
      style={{ height: sectionHeight, isolation: 'isolate' }}
      id={"horizontal-scroll"}
    >
      <div ref={innerRef} className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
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
                    <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', textAlign: subtitleAlignment, animated: false, maxWidth: '100%' }} />
                  </div>
                  <div className={`${descFont} ${descWeight}`}>
                    <RichText field={item.description} config={{ textColor: 'rgba(255, 255, 255, 0.9)', textAlign: descAlignment, animated: false, maxWidth: '100%' }} />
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
              <div key={index} className="relative w-screen h-full flex items-end justify-start px-4 sm:px-6 md:px-8 lg:px-16 pb-12 lg:pb-16" data-slide={index}>
                {hasLink && linkUrl ? (
                  <TransitionLink href={linkUrl} className="w-full transition-opacity hover:opacity-80">{content}</TransitionLink>
                ) : content}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HorizontalScroll;
