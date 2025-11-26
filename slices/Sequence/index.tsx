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
import { calculateSequencePinEnd, calculateSequenceHeight, SCROLL_PIN_CONFIG } from '@/utils/scrollPinning';
import { Icon } from '@iconify/react';
import { getSequenceStrings } from '@/utils/sequenceLocalization';
import type { SimpleLocale } from '@/i18n';
import RichText from '@/components/RichText';
import Image from 'next/image';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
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

const getImageUrl = (bucketImagePath: string): string => {
  return `/api/image?bucketPath=${encodeURIComponent(bucketImagePath)}`;
};

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#FFFFFF';

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  // Unique ID for this instance to avoid ScrollTrigger conflicts (matches Vue pattern)
  const uniqueId = useRef(`sequence-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

  const endFadeOut = slice.primary.end_fade_out as boolean || false;
  const bucketPath = slice.primary.s3_bucket_url as string || '';
  const showScrollIndicatorProp = slice.primary.show_scroll_indicator ?? true;
  const backgroundType = slice.primary.background_type as string || 'color';
  const backgroundColor = slice.primary.background_color as string || '#000000';
  const backgroundImage = slice.primary.background_image;


  const animState = useRef({
    currentIndex: 0,
    animating: false,
    lastWheel: 0,
    timeline: null as gsap.core.Timeline | null,
    isPinned: false,
    imageIndex: -1
  });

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

  useEffect(() => {
    if (!bucketPath) return;

    // Set loading state to prevent scrolling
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

        // Clear loading state after images are loaded
        if (typeof window !== 'undefined') {
          window.sequenceLoading = false;
        }
      } catch (error) {
        setLoadingState({
          isLoaded: false,
          images: [],
          error: error instanceof Error ? error.message : 'Failed to load images'
        });

        // Clear loading state even on error
        if (typeof window !== 'undefined') {
          window.sequenceLoading = false;
        }
      }
    };

    initializeSequence();

    // Cleanup on unmount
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
    const state = animState.current;

    const textElements = Array.from(inner.querySelectorAll<HTMLDivElement>('.text-section-item')).sort((a, b) =>
      parseInt(a.getAttribute('data-section-index') || '0') - parseInt(b.getAttribute('data-section-index') || '0')
    );
    const imageElements = Array.from(inner.querySelectorAll<HTMLDivElement>('.sequence-image'));
    const totalFrames = loadingState.images.length;
    const enableSnapping = textSections.length > 0;

    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const splitInstances: SplitTextInstance[] = [];
    const textLines: HTMLElement[][] = [];

    textElements.forEach((el, index) => {
      gsap.set(el, { autoAlpha: 0, visibility: 'hidden', zIndex: 0 });

      // Clean existing state
      el.querySelectorAll('.split-line-mask').forEach(mask => mask.remove());

      const textContent = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
      const allLines: HTMLElement[] = [];

      textContent.forEach(textEl => {
        const split = createSplitTextWithMask(textEl as HTMLElement);
        splitInstances.push(split);
        allLines.push(...split.lines);
      });

      textLines[index] = allLines;
      gsap.set(allLines, { yPercent: 110, willChange: 'transform' });
    });

    imageElements.forEach(el => gsap.set(el, { opacity: 0 }));

    const imageProxy = { frame: 0 };

    const updateImages = (frame: number) => {
      const clampedFrame = Math.round(Math.max(0, Math.min(totalFrames - 1, frame)));
      if (clampedFrame !== state.imageIndex) {
        state.imageIndex = clampedFrame;
        imageElements.forEach((el, i) => {
          gsap.set(el, { opacity: i === clampedFrame ? 1 : 0 });
        });
      }
    };

    gsap.set(imageElements[0], { opacity: 1 });
    state.imageIndex = 0;

    const mm = gsap.matchMedia();

    mm.add("all", () => {
      if (enableSnapping && textSections.length > 0) {
        const totalSections = endFadeOut ? textSections.length + 1 : textSections.length;

        const navigate = (targetIndex: number) => {
          if (state.animating || targetIndex === state.currentIndex) return;

          const clampedIndex = Math.max(0, Math.min(totalSections - 1, targetIndex));
          if (clampedIndex === state.currentIndex) return;

          if (state.timeline) {
            state.timeline.kill();
            state.timeline = null;
          }

          state.animating = true;
          const previousIndex = state.currentIndex;
          state.currentIndex = clampedIndex;

          const isFadeOut = clampedIndex === textSections.length;
          const wasInFadeOut = previousIndex === textSections.length;
          const direction = clampedIndex > previousIndex ? 1 : -1;

          const tl = gsap.timeline({
            onComplete: () => {
              state.animating = false;
              state.timeline = null;
            }
          });

          state.timeline = tl;

          if (wasInFadeOut && !isFadeOut) {
            gsap.set(inner, { opacity: 1 });
          }

          if (isFadeOut) {
            const lastLines = textLines[textSections.length - 1];
            if (lastLines?.length) {
              tl.to(lastLines, {
                y: '-100%',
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
                state.isPinned = false;
                if (scrollTriggerRef.current) {
                  scrollTriggerRef.current.scroll(scrollTriggerRef.current.end + 1);
                }
              }
            }, 0.3);
            return;
          }

          const exitY = direction === 1 ? '-100%' : '100%';
          const entryY = direction === 1 ? '100%' : '-100%';

          const prevTextIndex = wasInFadeOut ? textSections.length - 1 : previousIndex;
          const currentTextIndex = clampedIndex;

          if (prevTextIndex >= 0 && prevTextIndex < textElements.length) {
            const prevEl = textElements[prevTextIndex];
            const prevLines = textLines[prevTextIndex];

            if (prevEl && prevLines?.length) {
              tl.to(prevLines, {
                yPercent: exitY === '-100%' ? -110 : 110,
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

        const handleWheel = (e: WheelEvent) => {
          if (!state.isPinned || !loadingState.isLoaded) return;

          const now = Date.now();
          const scrollingDown = e.deltaY > 0;
          const atLastSection = state.currentIndex >= totalSections - 1;
          const atFirstSection = state.currentIndex <= 0;

          if (Math.abs(e.deltaY) < 8) return;
          if (!scrollingDown && atFirstSection) return;

          if (state.animating || now - state.lastWheel < 300) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }

          if (atLastSection && scrollingDown) {
            if (endFadeOut && state.currentIndex === textSections.length - 1) {
              e.preventDefault();
              e.stopPropagation();
              state.lastWheel = now;
              navigate(textSections.length);
              return;
            }

            if (state.currentIndex === textSections.length) {
              // At fade-out section, allow natural scroll to continue
              return;
            }

            return;
          }

          e.preventDefault();
          e.stopPropagation();
          state.lastWheel = now;

          const direction = scrollingDown ? 1 : -1;
          navigate(state.currentIndex + direction);
        };

        let touchStartY = 0;
        let touchStartX = 0;

        const handleTouchStart = (e: TouchEvent) => {
          if (!state.isPinned) return;
          touchStartY = e.touches[0].clientY;
          touchStartX = e.touches[0].clientX;
        };

        const handleTouchMove = (e: TouchEvent) => {
          if (!state.isPinned) return;
          e.preventDefault();
        };

        const handleTouchEnd = (e: TouchEvent) => {
          if (!state.isPinned || state.animating) return;

          const touchEndY = e.changedTouches[0].clientY;
          const touchEndX = e.changedTouches[0].clientX;
          const deltaY = touchStartY - touchEndY;
          const deltaX = touchStartX - touchEndX;

          const isVerticalSwipe = Math.abs(deltaY) > Math.abs(deltaX);
          const threshold = 50;

          if (isVerticalSwipe && Math.abs(deltaY) > threshold) {
            const direction = deltaY > 0 ? 1 : -1;
            const targetIndex = state.currentIndex + direction;

            if (targetIndex >= 0 && targetIndex < totalSections) {
              navigate(targetIndex);
            }
          }
        };

        window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
        container.addEventListener('touchstart', handleTouchStart, { passive: true });
        container.addEventListener('touchmove', handleTouchMove, { passive: false });
        container.addEventListener('touchend', handleTouchEnd, { passive: true });

        // Create ScrollTrigger with Vue pattern: unique ID, pinSpacing: false, end: "bottom bottom"
        scrollTriggerRef.current = ScrollTrigger.create({
          id: uniqueId.current,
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
            state.isPinned = self.isActive;
          },
          onEnter: () => {
            state.isPinned = true;
            if (state.timeline) {
              state.timeline.kill();
              state.timeline = null;
            }

            state.currentIndex = -1;
            state.animating = false;

            textElements.forEach((el, i) => {
              gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
              if (textLines[i]) {
                gsap.set(textLines[i], { yPercent: 110 });
              }
            });

            imageProxy.frame = 0;
            state.imageIndex = 0;
            imageElements.forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0 }));

            requestAnimationFrame(() => {
              if (state.currentIndex === -1 && state.isPinned) {
                navigate(0);
              }
            });
          },
          onEnterBack: () => {
            state.isPinned = true;
            gsap.set(inner, { opacity: 1 });

            if (state.timeline) {
              state.timeline.kill();
              state.timeline = null;
            }

            state.currentIndex = -1;
            state.animating = false;

            textElements.forEach((el, i) => {
              gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
              if (textLines[i]) {
                gsap.set(textLines[i], { yPercent: 110 });
              }
            });

            const lastSection = textSections[textSections.length - 1];
            const lastFrame = Math.floor((lastSection.endPercentage / 100) * (totalFrames - 1));
            imageProxy.frame = lastFrame;
            state.imageIndex = lastFrame;
            imageElements.forEach((el, i) => gsap.set(el, { opacity: i === lastFrame ? 1 : 0 }));

            requestAnimationFrame(() => {
              if (state.isPinned) {
                navigate(textSections.length - 1);
              }
            });
          },
          onLeave: () => {
            state.isPinned = false;
          },
          onLeaveBack: () => {
            state.isPinned = false;
            gsap.set(inner, { opacity: 1 });
          }
        });

        state.currentIndex = -1;
        gsap.set(inner, { opacity: 1 });

        return () => {
          window.removeEventListener('wheel', handleWheel);
          container.removeEventListener('touchstart', handleTouchStart);
          container.removeEventListener('touchmove', handleTouchMove);
          container.removeEventListener('touchend', handleTouchEnd);
          cleanupSplitText(container, splitInstances);
        };
      } else {
        // Scrub mode ScrollTrigger with Vue pattern
        scrollTriggerRef.current = ScrollTrigger.create({
          id: uniqueId.current,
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
        if (scrollTriggerRef.current) scrollTriggerRef.current.kill();
      };
    });

    return () => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.kill();
        scrollTriggerRef.current = null;
      }
      mm.revert();
    };
  }, { scope: containerRef, dependencies: [loadingState.isLoaded, loadingState.images.length, endFadeOut, textSections] });

  useGSAP(() => {
    let resizeTimer: ReturnType<typeof setTimeout>;
    let lastWidth = window.innerWidth;

    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const widthChanged = currentWidth !== lastWidth;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (widthChanged || currentWidth >= 768) {
          lastWidth = currentWidth;
          // Only refresh THIS instance, not all ScrollTriggers (matches Vue pattern)
          if (scrollTriggerRef.current) {
            scrollTriggerRef.current.refresh();
          }
        }
      }, 150);
    };

    window.addEventListener('resize', handleResize);

    // Single refresh for THIS instance only after setup (matches Vue pattern)
    setTimeout(() => {
      if (scrollTriggerRef.current) {
        scrollTriggerRef.current.refresh();
      }
    }, 100);

    return () => {
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
    };
  }, { dependencies: [] });

  const sectionHeight = useMemo(() => {
    if (textSections.length > 0) {
      return calculateSequenceHeight(textSections.length, endFadeOut);
    }
    // For scrub mode (no text sections), use 300vh + 100vh for initial screen
    return '400vh';
  }, [textSections.length, endFadeOut]);

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-scroll-trigger-id={uniqueId.current}
      className="relative w-full"
      style={{ height: sectionHeight, backgroundColor, isolation: 'isolate' }}
    >
      <div
        ref={innerRef}
        className="w-full h-screen overflow-hidden z-0"
        style={{ backgroundColor }}>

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
