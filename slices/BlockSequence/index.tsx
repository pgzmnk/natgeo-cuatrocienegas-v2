'use client';

import React, { useRef, useMemo} from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import RichText from '@/components/RichText';
import MediaRenderer from '@/components/MediaRenderer';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { createSplitTextWithMask, cleanupSplitText } from '@/utils/splitTextUtils';
import type { SplitTextInstance } from '@/utils/splitTextUtils';
import { calculateSnapPinEnd, SCROLL_PIN_CONFIG } from '@/utils/scrollPinning';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

const ANIMATION_CONFIG = {
  EXIT_DURATION: 0.6,
  EXIT_STAGGER: 0.04,
  FADE_DURATION: 0.5,
  ENTRY_DURATION: 0.8,
  ENTRY_STAGGER: 0.08,
  ENTRY_DELAY: 0,
  SLIDE_DURATION: 0.55,
  FADE_IN_DURATION: SCROLL_PIN_CONFIG.FADE_IN_DURATION,
  FADE_OUT_DURATION: SCROLL_PIN_CONFIG.FADE_OUT_DURATION,
  FADE_IN_DELAY: 0.05,
  EASE: "cubic-bezier(.74,.35,0,.97)" as const,
} as const;

const INTERACTION_CONFIG = {
  WHEEL_THRESHOLD: 10,
  WHEEL_COOLDOWN_MS: 100,
  SWIPE_THRESHOLD: 30,
} as const;

export type BlockSequenceProps = SliceComponentProps<Content.BlockSequenceSlice>;

interface PhraseItem {
  phrase: Content.BlockSequenceSliceDefaultPrimaryPhraseItem['phrase'];
  text_alignment?: string;
  font_family?: string;
  font_weight?: string;
  text_color?: string;
}

interface PhraseItemProps {
  item: PhraseItem;
  index: number;
  itemRef: React.RefObject<HTMLDivElement> | ((el: HTMLDivElement | null) => void);
  mainColor?: string;
}

const PhraseItem: React.FC<PhraseItemProps> = ({ item, itemRef, mainColor = '#ffffff', index }) => {
  const fontMap: Record<string, string> = {
    'switzer': 'font-switzer',
    'bamba': 'font-bamba-bold',
    'averia': 'font-averia-serif-libre',
    'inter': 'font-inter'
  };

  const weightMap: Record<string, string> = {
    'normal': 'font-normal',
    'bold': 'font-bold',
    'light': 'font-light',
    'medium': 'font-medium'
  };

  const alignmentMap: Record<string, 'text-left' | 'text-center' | 'text-right'> = {
    'left': 'text-left',
    'center': 'text-center',
    'right': 'text-right'
  };

  const alignment = item.text_alignment as string || 'center';
  const fontFamily = item.font_family as string || 'switzer';
  const fontWeight = item.font_weight as string || 'normal';
  const textColor = item.text_color as string || mainColor;

  const fontClass = fontMap[fontFamily] || 'font-switzer';
  const weightClass = weightMap[fontWeight] || 'font-normal';
  const textAlign = alignmentMap[alignment] || 'text-center';

  return (
    <div ref={itemRef} className="absolute inset-0 w-full h-full flex items-center justify-center pointer-events-none opacity-0" data-phrase-index={index}>
      <div className={`max-w-6xl mx-auto px-8 md:px-12 lg:px-16 ${weightClass}`}>
        <RichText
          field={item.phrase}
          config={{
            textColor,
            textAlign,
            animated: false,
            maxWidth: '100%',
            headingFont: fontClass,
            bodyFont: fontClass,
          }}
        />
      </div>
    </div>
  );
};

const BlockSequence: React.FC<BlockSequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#ffffff';

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const backgroundRef = useRef<HTMLDivElement>(null);
  const phraseRefs = useRef<(HTMLDivElement | null)[]>([]);
  const currentPhraseRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const lastWheelTimeRef = useRef(0);
  const lastExitPhraseRef = useRef(0);
  const gotoSlideRef = useRef<((index: number, immediate?: boolean) => void) | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  // Unique ID for this instance to avoid ScrollTrigger conflicts (matches Vue pattern)
  const uniqueId = useRef(`block-sequence-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);

  const phrases = slice.primary.phrase as PhraseItem[] | undefined;
  const phraseTexts = useMemo(() => phrases || [], [phrases]);
  const totalItems = phraseTexts.length;

  // Calculate section height for pinSpacing: false pattern (matches Vue)
  const sectionHeight = `${(totalItems + 1) * 100}vh`;

  const isColorBackground = slice.variation === 'default';
  const isMediaBackground = slice.variation === 'mediaBackground';
  const isEmbedBackground = slice.variation === 'embedBackground';

  const backgroundColor = isColorBackground ? (slice.primary.background_color as string | null) : null;
  const backgroundMedia = isMediaBackground ? slice.primary.background_media : null;
  const backgroundEmbedUrl = isEmbedBackground ? (slice.primary.background_embed_url as string | null) : null;

  const getBackgroundStyles = (): React.CSSProperties => {
    if (isColorBackground && backgroundColor) {
      return { backgroundColor };
    }
    return { backgroundColor: 'transparent' };
  };

  const shouldRenderMedia = useMemo(() => {
    if (isMediaBackground && isFilled.linkToMedia(backgroundMedia)) {
      return true;
    }
    if (isEmbedBackground && backgroundEmbedUrl) {
      return true;
    }
    return false;
  }, [isMediaBackground, isEmbedBackground, backgroundMedia, backgroundEmbedUrl]);

  useGSAP(() => {
    if (!totalItems || !containerRef.current || !innerRef.current) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const background = backgroundRef.current;
    const phraseElements = phraseRefs.current.filter(Boolean);

    if (!phraseElements.length) return;

    // Cleanup existing ScrollTrigger for THIS instance only (matches Vue pattern)
    if (scrollTriggerRef.current) {
      scrollTriggerRef.current.kill();
      scrollTriggerRef.current = null;
    }

    const splitInstances: SplitTextInstance[] = [];
    const phraseLines: HTMLElement[][] = [];

    phraseElements
      .filter((el): el is HTMLDivElement => el !== null)
      .forEach((el, index) => {
        // Clean existing state
        el.querySelectorAll('.split-line-mask').forEach(mask => mask.remove());

        const textElements = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
        const allLines: HTMLElement[] = [];

        textElements.forEach(textEl => {
          const split = createSplitTextWithMask(textEl as HTMLElement);
          splitInstances.push(split);
          allLines.push(...split.lines);
        });

        phraseLines[index] = allLines;
        gsap.set(allLines, { yPercent: 110 });
        gsap.set(el, { opacity: 0 });
      });

    if (background) {
      gsap.set(background, { opacity: 0 });
    }

    // Initialize without container visibility toggle (matches Vue pattern - simpler)
    currentPhraseRef.current = 0;
    isAnimatingRef.current = false;
    lastExitPhraseRef.current = 0;

    const transitionToPhrase = (fromIndex: number, toIndex: number, immediate = false) => {
      if (isAnimatingRef.current && !immediate) return;
      if (fromIndex === toIndex) return;

      isAnimatingRef.current = true;
      const scrollingDown = toIndex > fromIndex;

      const timeline = gsap.timeline({
        onComplete: () => {
          isAnimatingRef.current = false;
          if (phraseLines[fromIndex]?.length) {
            gsap.set(phraseLines[fromIndex], { yPercent: 110 });
          }
        }
      });

      if (phraseElements[fromIndex] && phraseLines[fromIndex]) {
        timeline.to(phraseLines[fromIndex], {
          yPercent: scrollingDown ? -110 : 110,
          duration: immediate ? 0.3 : ANIMATION_CONFIG.EXIT_DURATION,
          ease: 'power2.in',
          stagger: ANIMATION_CONFIG.EXIT_STAGGER
        }, 0);

        timeline.to(phraseElements[fromIndex], {
          opacity: 0,
          duration: immediate ? 0.2 : ANIMATION_CONFIG.FADE_DURATION
        }, 0);

        timeline.set(phraseElements[fromIndex], {
          visibility: 'hidden'
        }, immediate ? 0.3 : ANIMATION_CONFIG.EXIT_DURATION);
      }

      if (phraseElements[toIndex] && phraseLines[toIndex]) {
        timeline.set(phraseElements[toIndex], {
          visibility: 'visible'
        }, immediate ? 0.3 : ANIMATION_CONFIG.EXIT_DURATION);

        timeline.to(phraseElements[toIndex], {
          opacity: 1,
          duration: immediate ? 0.2 : ANIMATION_CONFIG.FADE_DURATION
        }, immediate ? 0.3 : (ANIMATION_CONFIG.EXIT_DURATION + ANIMATION_CONFIG.ENTRY_DELAY));

        timeline.fromTo(phraseLines[toIndex],
          { yPercent: 110 },
          {
            yPercent: 0,
            duration: immediate ? 0.4 : ANIMATION_CONFIG.ENTRY_DURATION,
            stagger: ANIMATION_CONFIG.ENTRY_STAGGER,
            ease: ANIMATION_CONFIG.EASE
          }, immediate ? 0.3 : (ANIMATION_CONFIG.EXIT_DURATION + ANIMATION_CONFIG.ENTRY_DELAY)
        );
      }
    };

    const gotoSlide = (index: number, immediate = false) => {
      if (isAnimatingRef.current && !immediate) return;

      const targetIndex = Math.max(0, Math.min(totalItems - 1, index));
      if (targetIndex === currentPhraseRef.current) return;

      transitionToPhrase(currentPhraseRef.current, targetIndex, immediate);
      currentPhraseRef.current = targetIndex;
    };

    gotoSlideRef.current = gotoSlide;

    const jumpToPhrase = (index: number) => {
      currentPhraseRef.current = index;

      phraseElements.forEach((el, idx) => {
        if (idx === index) {
          gsap.set(el, { opacity: 1, visibility: 'visible' });
          if (phraseLines[idx]?.length) {
            gsap.set(phraseLines[idx], { yPercent: 0 });
          }
        } else {
          gsap.set(el, { opacity: 0, visibility: 'hidden' });
          if (phraseLines[idx]?.length) {
            gsap.set(phraseLines[idx], { yPercent: 110 });
          }
        }
      });
    };

    let currentAnimation: gsap.core.Tween | null = null;

    const animateContent = (show: boolean, onComplete?: () => void) => {
      const targets = [background].filter(Boolean);

      if (currentAnimation) currentAnimation.kill();

      // Simplified - no container visibility toggle (matches Vue pattern)
      if (show && phraseElements[currentPhraseRef.current]) {
        gsap.set(phraseElements[currentPhraseRef.current], {
          visibility: 'visible',
          opacity: 1
        });

        if (phraseLines[currentPhraseRef.current]?.length) {
          gsap.fromTo(phraseLines[currentPhraseRef.current],
            { yPercent: 110 },
            {
              yPercent: 0,
              duration: ANIMATION_CONFIG.ENTRY_DURATION,
              stagger: ANIMATION_CONFIG.ENTRY_STAGGER,
              ease: ANIMATION_CONFIG.EASE,
              delay: ANIMATION_CONFIG.FADE_IN_DELAY
            }
          );
        }
      } else if (!show) {
        phraseElements.forEach((el, idx) => {
          if (el && idx === currentPhraseRef.current) {
            gsap.to(el, {
              opacity: 0,
              duration: ANIMATION_CONFIG.FADE_OUT_DURATION
            });

            if (phraseLines[idx]?.length) {
              gsap.to(phraseLines[idx], {
                yPercent: -110,
                duration: ANIMATION_CONFIG.EXIT_DURATION,
                ease: 'power2.in',
                stagger: ANIMATION_CONFIG.EXIT_STAGGER
              });
            }
          }
        });
      }

      if (targets.length > 0) {
        currentAnimation = gsap.to(targets, {
          opacity: show ? 1 : 0,
          duration: show ? ANIMATION_CONFIG.FADE_IN_DURATION : ANIMATION_CONFIG.FADE_OUT_DURATION,
          delay: show ? ANIMATION_CONFIG.FADE_IN_DELAY : 0,
          ease: 'power2.' + (show ? 'out' : 'in'),
          overwrite: true,
          onComplete
        });
      } else if (onComplete) {
        gsap.delayedCall(show ? ANIMATION_CONFIG.FADE_IN_DURATION : ANIMATION_CONFIG.FADE_OUT_DURATION, onComplete);
      }
    };

    const showContent = () => animateContent(true);
    const hideContent = (onComplete?: () => void) => animateContent(false, onComplete);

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
        jumpToPhrase(lastExitPhraseRef.current || 0);
        showContent();
      },

      onLeave: () => {
        lastExitPhraseRef.current = currentPhraseRef.current;
        hideContent();
      },

      onEnterBack: () => {
        jumpToPhrase(lastExitPhraseRef.current >= totalItems - 1 ? totalItems - 1 : lastExitPhraseRef.current);
        showContent();
      },

      onLeaveBack: () => {
        lastExitPhraseRef.current = currentPhraseRef.current;
        hideContent();
      }
    });

    // Store reference for instance-specific refresh
    scrollTriggerRef.current = st;

    // Check if already in viewport (matches Vue pattern)
    if (st.isActive) {
      jumpToPhrase(0);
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

      lastExitPhraseRef.current = direction > 0 ? totalItems - 1 : 0;
      isAnimatingRef.current = true;

      hideContent(() => {
        const element = st.trigger || container;
        const rect = element.getBoundingClientRect();
        const targetScroll = rect.top + window.scrollY +
          (direction > 0 ? (totalItems + 1) : -1) * window.innerHeight;

        window.scrollTo({ top: targetScroll, behavior: 'smooth' });

        setTimeout(() => {
          isAnimatingRef.current = false;
        }, 800);
      });
    };

    const handleNavigation = (direction: number) => {
      const targetPhrase = currentPhraseRef.current + direction;

      if (targetPhrase >= totalItems) exitBoundary(1);
      else if (targetPhrase < 0) exitBoundary(-1);
      else gotoSlide(targetPhrase);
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
      if (!st.isActive) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!st.isActive) return;
      e.preventDefault();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!st.isActive) return;
      if (isAnimatingRef.current) return;

      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStartY - touchEndY;
      const deltaX = touchStartX - touchEndX;

      const isVerticalSwipe = Math.abs(deltaY) > Math.abs(deltaX);
      const threshold = INTERACTION_CONFIG.SWIPE_THRESHOLD;

      if (isVerticalSwipe && Math.abs(deltaY) > threshold) {
        handleNavigation(deltaY > 0 ? 1 : -1);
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
      handleNavigation(direction);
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

      // Use utility for cleanup
      cleanupSplitText(container, splitInstances);
    };
  }, {
    scope: containerRef,
    dependencies: [totalItems]
  });

  if (!phraseTexts.length) {
    return null;
  }

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-black"
      data-scroll-trigger-id={uniqueId.current}
      style={{ height: sectionHeight, isolation: 'isolate' }}
    >
      <div ref={innerRef} className="relative w-full h-screen overflow-hidden" style={getBackgroundStyles()}>
        {shouldRenderMedia && (
          <div ref={backgroundRef} className="absolute inset-0 w-full h-full opacity-0 z-0">
            {isMediaBackground && isFilled.linkToMedia(backgroundMedia) ? (
              <>
                <MediaRenderer
                  mediaSource={backgroundMedia}
                  mediaVariant="media"
                  className="w-full h-full object-cover"
                  containerClassName="absolute inset-0 w-full h-full"
                />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : isEmbedBackground && backgroundEmbedUrl ? (
              <>
                <MediaRenderer
                  embedUrl={backgroundEmbedUrl}
                  mediaVariant="embed"
                  className="w-full h-full"
                  containerClassName="absolute inset-0 w-full h-full"
                />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : null}
          </div>
        )}

        <div className="relative w-full h-full z-10">
          {phraseTexts.map((item, index) => (
            <PhraseItem
              key={index}
              item={item}
              index={index}
              itemRef={(el: HTMLDivElement | null) => { phraseRefs.current[index] = el; }}
              mainColor={mainColor}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default BlockSequence;