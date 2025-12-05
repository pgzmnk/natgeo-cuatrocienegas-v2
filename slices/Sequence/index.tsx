'use client';

import { FC, useRef, useState, useMemo, useEffect } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { createSplitTextWithMask, cleanupSplitText } from '@/utils/splitTextUtils';
import type { SplitTextInstance } from '@/utils/splitTextUtils';
import { SCROLL_PIN_CONFIG } from '@/utils/scrollPinning';
import { Icon } from '@iconify/react';
import { getSequenceStrings } from '@/utils/sequenceLocalization';
import type { SimpleLocale } from '@/i18n';
import RichText from '@/components/RichText';
import Image from 'next/image';
import useWindowSize from '@/hooks/useWindowSize';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

declare global {
  interface Window {
    sequenceLoading?: boolean;
  }
}

export type SequenceProps = SliceComponentProps<Content.SequenceSlice>;

interface TextSection {
  startPercentage: number;
  endPercentage: number;
  subtitle: RichTextField;
  title: RichTextField;
  description: RichTextField;
  horizontalPosition: 'left' | 'center' | 'right';
  yPosition: number;
  textColor?: string;
  textSize: 'small' | 'medium' | 'large';
  backgroundType: 'transparent' | 'color' | 'glassmorphism';
  backgroundColor?: string;
}

interface ImageData {
  id: number;
  url: string;
  filename: string;
  bucketImagePath: string;
}

interface LoadingState {
  isLoaded: boolean;
  images: ImageData[];
  error: string | null;
}

const POSITION_CLASSES = {
  left: "text-left max-w-2xl mr-auto",
  center: "text-center max-w-5xl mx-auto",
  right: "text-right max-w-2xl ml-auto"
};

const BG_CLASSES = {
  transparent: "",
  color: "backdrop-blur-sm",
  glassmorphism: "bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl"
};

const ALIGN_MAP = {
  left: 'text-left' as const,
  center: 'text-center' as const,
  right: 'text-right' as const
};

const INTERACTION = {
  WHEEL_THRESHOLD: 8,
  WHEEL_COOLDOWN_MS: 300,
  SWIPE_THRESHOLD: 50,
};

const getImageUrl = (bucketImagePath: string): string => {
  return `/api/image?bucketPath=${encodeURIComponent(bucketImagePath)}`;
};

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#FFFFFF';

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  const { windowWidth } = useWindowSize();
  const isMobile = windowWidth < 768;

  const endFadeOut = slice.primary.end_fade_out as boolean || false;
  const bucketPath = slice.primary.s3_bucket_url as string || '';
  const showScrollIndicatorProp = slice.primary.show_scroll_indicator ?? true;
  const backgroundType = slice.primary.background_type as string || 'color';
  const backgroundColor = slice.primary.background_color as string || '#000000';
  const backgroundImage = slice.primary.background_image;

  const [loadingState, setLoadingState] = useState<LoadingState>({
    isLoaded: false,
    images: [],
    error: null
  });

  const [showScrollIndicator, setShowScrollIndicator] = useState(true);
  const [locale, setLocale] = useState<SimpleLocale>('en');

  const textSections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];

    return items
      .map((item) => ({
        startPercentage: item.start_percentage || 0,
        endPercentage: item.end_percentage || 100,
        subtitle: item.subtitle || [],
        title: item.title || [],
        description: item.description || [],
        horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') || 'center',
        yPosition: 50 - ((item.y_position || 0) / 2),
        textColor: item.text_color || mainColor,
        textSize: (item.text_size as 'small' | 'medium' | 'large') || 'medium',
        backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') || 'transparent',
        backgroundColor: item.background_color || '#000000'
      }))
      .sort((a, b) => a.startPercentage - b.startPercentage);
  }, [slice.primary.text_items, mainColor]);

  // Fixed 200vh for discrete navigation (100vh content + 100vh buffer)
  const sectionHeight = '200vh';

  useEffect(() => {
    if (!bucketPath) return;

    if (typeof window !== 'undefined') {
      window.sequenceLoading = true;
    }

    const initializeSequence = async () => {
      try {
        const response = await fetch(`/api/images?bucketPath=${encodeURIComponent(bucketPath)}`);
        const data = await response.json();

        if (!response.ok || !data.success || !data.data?.length) {
          throw new Error(data.message || 'Failed to fetch images');
        }

        setLoadingState({ isLoaded: true, images: data.data, error: null });

        if (typeof window !== 'undefined') {
          window.sequenceLoading = false;
        }
      } catch (error) {
        setLoadingState({
          isLoaded: false,
          images: [],
          error: error instanceof Error ? error.message : 'Failed to load images'
        });

        if (typeof window !== 'undefined') {
          window.sequenceLoading = false;
        }
      }
    };

    initializeSequence();

    return () => {
      if (typeof window !== 'undefined') {
        window.sequenceLoading = false;
      }
    };
  }, [bucketPath]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const htmlLang = document.documentElement.lang;
      setLocale(htmlLang.startsWith('es') ? 'es' : 'en');

      const handleScroll = () => setShowScrollIndicator(window.scrollY <= 100);
      window.addEventListener('scroll', handleScroll, { passive: true });
      return () => window.removeEventListener('scroll', handleScroll);
    }
  }, []);

  useGSAP(() => {
    if (!loadingState.isLoaded || !containerRef.current || !innerRef.current || loadingState.images.length === 0) return;

    const container = containerRef.current;
    const inner = innerRef.current;

    const textElements = Array.from(inner.querySelectorAll<HTMLDivElement>('.text-section-item')).sort((a, b) =>
      parseInt(a.getAttribute('data-section-index') || '0') - parseInt(b.getAttribute('data-section-index') || '0')
    );
    const imageElements = Array.from(inner.querySelectorAll<HTMLDivElement>('.sequence-image'));
    const totalFrames = loadingState.images.length;
    const enableSnapping = textSections.length > 0;

    // Clean up existing ScrollTrigger
    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const splitInstances: SplitTextInstance[] = [];
    const textLines: HTMLElement[][] = [];

    textElements.forEach((el, index) => {
      gsap.set(el, { autoAlpha: 0, visibility: 'hidden', zIndex: 0 });
      el.querySelectorAll('.split-line-mask').forEach(mask => mask.remove());

      const textContent = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
      const allLines: HTMLElement[] = [];

      textContent.forEach(textEl => {
        const split = createSplitTextWithMask(textEl as HTMLElement);
        splitInstances.push(split);
        allLines.push(...split.lines);
      });

      textLines[index] = allLines;
      gsap.set(allLines, { yPercent: 110 });
    });

    imageElements.forEach(el => gsap.set(el, { opacity: 0 }));

    // State
    let currentIndex = -1;
    let isAnimating = false;
    let lastWheelTime = 0;
    let isPinned = false;
    let imageIndex = -1;
    let currentTimeline: gsap.core.Timeline | null = null;
    let touchStartY = 0;
    let touchStartX = 0;

    const imageProxy = { frame: 0 };

    const updateImages = (frame: number) => {
      const clampedFrame = Math.round(Math.max(0, Math.min(totalFrames - 1, frame)));
      if (clampedFrame !== imageIndex) {
        imageIndex = clampedFrame;
        imageElements.forEach((el, i) => {
          gsap.set(el, { opacity: i === clampedFrame ? 1 : 0 });
        });
      }
    };

    gsap.set(imageElements[0], { opacity: 1 });
    imageIndex = 0;

    if (enableSnapping && textSections.length > 0) {
      const totalSections = endFadeOut ? textSections.length + 1 : textSections.length;

      const navigate = (targetIndex: number) => {
        if (isAnimating || targetIndex === currentIndex) return;

        const clampedIndex = Math.max(0, Math.min(totalSections - 1, targetIndex));
        if (clampedIndex === currentIndex) return;

        if (currentTimeline) {
          currentTimeline.kill();
          currentTimeline = null;
        }

        isAnimating = true;
        const previousIndex = currentIndex;
        currentIndex = clampedIndex;

        const isFadeOut = clampedIndex === textSections.length;
        const wasInFadeOut = previousIndex === textSections.length;
        const direction = clampedIndex > previousIndex ? 1 : -1;

        const tl = gsap.timeline({
          onComplete: () => {
            isAnimating = false;
            currentTimeline = null;
          }
        });

        currentTimeline = tl;

        if (wasInFadeOut && !isFadeOut) {
          gsap.set(inner, { opacity: 1 });
        }

        if (isFadeOut) {
          const lastLines = textLines[textSections.length - 1];
          if (lastLines?.length) {
            tl.to(lastLines, {
              yPercent: -110,
              duration: 0.5,
              ease: "power2.inOut",
              stagger: 0.02
            }, 0);
          }
          tl.to(inner, {
            opacity: 0,
            duration: SCROLL_PIN_CONFIG.FADE_OUT_DURATION,
            ease: "power1.out",
            onComplete: () => {
              isPinned = false;
              // Reset touch-action to allow native scroll after fade-out
              container.style.touchAction = '';
            }
          }, 0.3);
          return;
        }

        const prevTextIndex = wasInFadeOut ? textSections.length - 1 : previousIndex;
        const currentTextIndex = clampedIndex;

        if (prevTextIndex >= 0 && prevTextIndex < textElements.length) {
          const prevEl = textElements[prevTextIndex];
          const prevLines = textLines[prevTextIndex];

          if (prevEl && prevLines?.length) {
            tl.to(prevLines, {
              yPercent: direction === 1 ? -110 : 110,
              duration: 0.6,
              ease: "power2.in",
              stagger: 0.04
            }, 0);

            tl.to(prevEl, {
              opacity: 0,
              duration: 0.4
            }, 0);

            tl.set(prevEl, {
              visibility: 'hidden'
            }, 0.6);
          }
        }

        const newEl = textElements[currentTextIndex];
        const newLines = textLines[currentTextIndex];

        if (newEl && newLines?.length) {
          tl.set(newEl, {
            visibility: 'visible',
            zIndex: 1
          }, 0.6)
            .to(newEl, {
              opacity: 1,
              duration: 0.3
            }, 0.6)
            .fromTo(newLines,
              { yPercent: 110 },
              {
                yPercent: 0,
                duration: 0.8,
                stagger: 0.08,
                ease: 'power2.out'
              }, 0.6);
        }

        const section = textSections[currentTextIndex];
        if (section) {
          const midFrame = Math.floor(((section.startPercentage + section.endPercentage) / 200) * (totalFrames - 1));
          tl.to(imageProxy, {
            frame: midFrame,
            duration: 1.0,
            ease: "power2.inOut",
            onUpdate: () => updateImages(imageProxy.frame)
          }, 0);
        }
      };

      // WINDOW-level wheel handler with CAPTURE phase to intercept before Lenis
      const handleWheel = (e: WheelEvent) => {
        if (!isPinned || !loadingState.isLoaded) return;

        const scrollingDown = e.deltaY > 0;
        const atLastSection = currentIndex >= totalSections - 1;
        const atFirstSection = currentIndex <= 0;

        if (Math.abs(e.deltaY) < INTERACTION.WHEEL_THRESHOLD) return;

        // At boundaries, don't capture - let Lenis handle natural scroll
        if (!scrollingDown && atFirstSection) return;
        if (scrollingDown && atLastSection && currentIndex === textSections.length) return;

        // Intercept event BEFORE Lenis processes it
        e.preventDefault();
        e.stopImmediatePropagation();

        const now = Date.now();
        if (isAnimating || now - lastWheelTime < INTERACTION.WHEEL_COOLDOWN_MS) {
          return;
        }

        lastWheelTime = now;

        if (atLastSection && scrollingDown && endFadeOut && currentIndex === textSections.length - 1) {
          navigate(textSections.length);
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
        const inFadeOut = endFadeOut && currentIndex === textSections.length;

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
        const inFadeOut = endFadeOut && currentIndex === textSections.length;

        // At first slide swiping up - allow exit (don't navigate)
        if (atFirstSection && swipingUp && Math.abs(deltaY) > INTERACTION.SWIPE_THRESHOLD) {
          // Reset touch-action to allow native scroll
          container.style.touchAction = '';
          return;
        }

        // In fade-out and ready - allow exit
        if (inFadeOut && readyToExit && swipingDown) {
          return;
        }

        const isVerticalSwipe = Math.abs(deltaY) > Math.abs(deltaX);

        if (isVerticalSwipe && Math.abs(deltaY) > INTERACTION.SWIPE_THRESHOLD) {
          const direction = deltaY > 0 ? 1 : -1;
          const targetIndex = currentIndex + direction;

          // Don't navigate past boundaries
          if (targetIndex < 0 || targetIndex >= totalSections) return;

          // At last real section going to fade out
          if (direction > 0 && currentIndex === textSections.length - 1 && endFadeOut) {
            navigate(textSections.length);
            // Set ready to exit after fade-out animation
            setTimeout(() => { readyToExit = true; }, SCROLL_PIN_CONFIG.FADE_OUT_DURATION * 1000 + 500);
            return;
          }

          navigate(targetIndex);
        }
      };

      scrollTriggerRef.current = ScrollTrigger.create({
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
          container.style.touchAction = self.isActive ? 'none' : '';
        },
        onEnter: () => {
          isPinned = true;
          container.style.touchAction = 'none';
          readyToExit = false;
          if (currentTimeline) {
            currentTimeline.kill();
            currentTimeline = null;
          }

          currentIndex = -1;
          isAnimating = false;
          gsap.set(inner, { opacity: 1 });

          textElements.forEach((el, i) => {
            gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
            if (textLines[i]) {
              gsap.set(textLines[i], { yPercent: 110 });
            }
          });

          imageProxy.frame = 0;
          imageIndex = 0;
          imageElements.forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0 }));

          requestAnimationFrame(() => {
            if (currentIndex === -1 && isPinned) {
              navigate(0);
            }
          });
        },
        onEnterBack: () => {
          isPinned = true;
          container.style.touchAction = 'none';
          readyToExit = false;
          gsap.set(inner, { opacity: 1 });

          if (currentTimeline) {
            currentTimeline.kill();
            currentTimeline = null;
          }

          currentIndex = -1;
          isAnimating = false;

          textElements.forEach((el, i) => {
            gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
            if (textLines[i]) {
              gsap.set(textLines[i], { yPercent: 110 });
            }
          });

          const lastSection = textSections[textSections.length - 1];
          const lastFrame = Math.floor((lastSection.endPercentage / 100) * (totalFrames - 1));
          imageProxy.frame = lastFrame;
          imageIndex = lastFrame;
          imageElements.forEach((el, i) => gsap.set(el, { opacity: i === lastFrame ? 1 : 0 }));

          requestAnimationFrame(() => {
            if (isPinned) {
              navigate(textSections.length - 1);
            }
          });
        },
        onLeave: () => {
          isPinned = false;
          container.style.touchAction = '';
        },
        onLeaveBack: () => {
          isPinned = false;
          container.style.touchAction = '';
          gsap.set(inner, { opacity: 1 });
        }
      });

      gsap.set(inner, { opacity: 1 });

      // WINDOW-level handlers with CAPTURE to intercept before Lenis
      window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
      window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
      window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
      window.addEventListener('touchend', handleTouchEnd, { passive: true, capture: true });

      return () => {
        container.style.touchAction = '';
        window.removeEventListener('wheel', handleWheel, { capture: true });
        window.removeEventListener('touchstart', handleTouchStart, { capture: true });
        window.removeEventListener('touchmove', handleTouchMove, { capture: true });
        window.removeEventListener('touchend', handleTouchEnd, { capture: true });
        cleanupSplitText(container, splitInstances);
      };
    } else {
      // Scrub mode
      scrollTriggerRef.current = ScrollTrigger.create({
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.3,
        pin: inner,
        pinSpacing: false,
        fastScrollEnd: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const progress = self.progress;
          const targetFrame = progress * (loadingState.images.length - 1);
          updateImages(targetFrame);

          const percentage = progress * 100;
          textSections.forEach((section, index) => {
            const element = textElements[index];
            if (!element) return;

            const fadeInBuffer = 4;
            const fadeOutBuffer = 4;
            let opacity = 1;
            let transform = 'translateY(0)';

            if (percentage < section.startPercentage - fadeInBuffer || percentage > section.endPercentage + fadeOutBuffer) {
              opacity = 0;
            } else if (percentage < section.startPercentage) {
              const prog = (percentage - (section.startPercentage - fadeInBuffer)) / fadeInBuffer;
              const easedProg = 1 - Math.pow(1 - prog, 3);
              opacity = easedProg;
              transform = `translateY(${(1 - easedProg) * 10}px)`;
            } else if (percentage > section.endPercentage) {
              const prog = 1 - ((percentage - section.endPercentage) / fadeOutBuffer);
              const easedProg = Math.pow(prog, 3);
              opacity = easedProg;
              transform = `translateY(${(1 - easedProg) * -10}px)`;
            }

            gsap.set(element, { visibility: 'visible', opacity, transform });
          });
        }
      });
    }

    return () => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.kill();
        scrollTriggerRef.current = null;
      }
    };
  }, { scope: containerRef, dependencies: [loadingState.isLoaded, loadingState.images.length, endFadeOut, textSections, isMobile] });

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative w-full"
      style={{ height: sectionHeight, backgroundColor, isolation: 'isolate' }}
    >
      <div
        ref={innerRef}
        className="w-full overflow-hidden z-0"
        style={{ backgroundColor, height: '100dvh' }}>

        {backgroundType === 'image' && backgroundImage && 'url' in backgroundImage && backgroundImage.url && (
          <div className="absolute inset-0 w-full h-full z-0">
            <Image
              src={backgroundImage.url}
              alt=""
              fill
              className="object-cover"
              priority
              quality={90}
            />
          </div>
        )}

        <div className="absolute inset-0 w-full h-full z-10">
          {loadingState.images.map((image, index) => (
            <div key={image.id} className="sequence-image absolute inset-0 w-full h-full opacity-0">
              <Image
                src={getImageUrl(image.bucketImagePath)}
                alt={image.filename}
                fill
                className="object-cover"
                priority={index === 0}
                quality={90}
                sizes="100vw"
              />
            </div>
          ))}
        </div>

        {loadingState.error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-50 p-8" style={{ backgroundColor }}>
            <div className="max-w-lg text-center">
              <h2 className="text-red-500 text-xl font-bold mb-4">Error Loading Sequence</h2>
              <p className="text-white mb-4">{loadingState.error}</p>
            </div>
          </div>
        )}

        {!loadingState.error && !loadingState.isLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-40" style={{ backgroundColor }}>
            <div className="w-12 h-12 border-[3px] border-white/30 border-t-white rounded-full animate-spin mb-4" />
            <p className="text-white/70 text-sm font-inter">Loading sequence...</p>
          </div>
        )}

        {textSections.length > 0 && (
          <div className="absolute inset-0 z-20 p-8 pointer-events-none">
            {textSections.map((section, index) => (
              <div
                key={index}
                className={`absolute inset-x-0 flex justify-${section.horizontalPosition} pointer-events-none px-6 md:px-10 lg:px-16 overflow-hidden`}
                style={{ top: `${section.yPosition}%`, transform: 'translateY(-50%)' }}
              >
                <div
                  className={`text-section-item w-full px-8 py-6 rounded-2xl transition-all duration-300 ${POSITION_CLASSES[section.horizontalPosition]} ${BG_CLASSES[section.backgroundType]}`}
                  data-section-index={index}
                  style={{
                    color: section.textColor || '#FFFFFF',
                    backgroundColor: section.backgroundType === 'color' && section.backgroundColor ? `${section.backgroundColor}B3` : undefined,
                    overflow: 'hidden'
                  }}
                >
                  {isFilled.richText(section.subtitle) && (
                    <RichText
                      field={section.subtitle}
                      config={{
                        textColor: section.textColor,
                        textAlign: ALIGN_MAP[section.horizontalPosition],
                        animated: false,
                        headingFont: 'font-averia-serif-libre',
                        bodyFont: 'font-averia-serif-libre'
                      }}
                    />
                  )}
                  {isFilled.richText(section.title) && (
                    <RichText
                      field={section.title}
                      config={{
                        textColor: section.textColor,
                        textAlign: ALIGN_MAP[section.horizontalPosition],
                        animated: false,
                        headingFont: 'font-bamba-bold',
                        bodyFont: 'font-bamba-bold'
                      }}
                    />
                  )}
                  {isFilled.richText(section.description) && (
                    <RichText
                      field={section.description}
                      config={{
                        textColor: section.textColor,
                        textAlign: ALIGN_MAP[section.horizontalPosition],
                        animated: false,
                        headingFont: 'font-averia-serif-libre',
                        bodyFont: 'font-averia-serif-libre',
                        maxWidth: '100%'
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {showScrollIndicatorProp && showScrollIndicator && loadingState.isLoaded && !loadingState.error && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="flex flex-col items-center gap-2">
              <Icon icon="guidance:down-arrow" className="text-white animate-bounce" width="32" height="32" />
              <span className="text-white text-sm font-averia-serif-libre tracking-wide">{getSequenceStrings(locale).scrollMore}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Sequence;
