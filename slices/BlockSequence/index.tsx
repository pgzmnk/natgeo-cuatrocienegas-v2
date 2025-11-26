'use client';

import React, { useRef, useMemo } from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import RichText from '@/components/RichText';
import MediaRenderer from '@/components/MediaRenderer';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

// Animation timing constants
const EXIT_DURATION = 0.6;
const EXIT_STAGGER = 0.04;
const FADE_DURATION = 0.5;
const ENTRY_DURATION = 0.8;
const ENTRY_STAGGER = 0.08;
const ENTRY_DELAY = 0;

// Interaction constants
const WHEEL_THRESHOLD = 10;
const WHEEL_COOLDOWN_MS = 100;
const SWIPE_THRESHOLD = 30;

interface SplitTextInstance {
  lines: HTMLElement[];
  revert: () => void;
}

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

  const phrases = slice.primary.phrase as PhraseItem[] | undefined;
  const phraseTexts = useMemo(() => phrases || [], [phrases]);
  const totalItems = phraseTexts.length;

  // Vue pattern: (totalItems + 1) * 100vh for proper pinning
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
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];

    if (!phraseElements.length) return;

    // Set initial states
    if (background) {
      gsap.set(background, { opacity: 0 });
    }

    const splitInstances: SplitTextInstance[] = [];
    const phraseLines: HTMLElement[][] = [];

    phraseElements.forEach((el, index) => {
      if (!el) return;

      const textElements = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
      const allLines: HTMLElement[] = [];

      textElements.forEach(textEl => {
        const split = new SplitText(textEl, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'line++',
        }) as unknown as SplitTextInstance;

        splitInstances.push(split);
        allLines.push(...split.lines);
      });

      phraseLines[index] = allLines;
      gsap.set(allLines, { y: '100%' });
      gsap.set(el, { opacity: 0, visibility: 'hidden' });
    });

    // State tracking
    let currentPhrase = 0;
    let isAnimating = false;
    let isFadedOut = false;  // Track if we've faded out (at exit state)
    let lastWheelTime = 0;
    let touchStartY = 0;
    let touchStartX = 0;

    // Transition between phrases with animation
    const transitionToPhrase = (fromIndex: number, toIndex: number, immediate = false) => {
      if (isAnimating && !immediate) return;
      if (fromIndex === toIndex) return;

      isAnimating = true;
      const scrollingDown = toIndex > fromIndex;

      const timeline = gsap.timeline({
        onComplete: () => {
          isAnimating = false;
          if (phraseLines[fromIndex]?.length) {
            gsap.set(phraseLines[fromIndex], { y: '100%' });
          }
        }
      });

      // Exit current phrase
      if (phraseElements[fromIndex] && phraseLines[fromIndex]) {
        timeline.to(phraseLines[fromIndex], {
          y: scrollingDown ? '-100%' : '100%',
          duration: immediate ? 0.3 : EXIT_DURATION,
          ease: 'power2.in',
          stagger: EXIT_STAGGER
        }, 0);

        timeline.to(phraseElements[fromIndex], {
          opacity: 0,
          duration: immediate ? 0.2 : FADE_DURATION
        }, 0);

        timeline.set(phraseElements[fromIndex], {
          visibility: 'hidden'
        }, immediate ? 0.3 : EXIT_DURATION);
      }

      // Enter new phrase
      if (phraseElements[toIndex] && phraseLines[toIndex]) {
        timeline.set(phraseElements[toIndex], {
          visibility: 'visible'
        }, immediate ? 0.3 : EXIT_DURATION);

        timeline.to(phraseElements[toIndex], {
          opacity: 1,
          duration: immediate ? 0.2 : FADE_DURATION
        }, immediate ? 0.3 : (EXIT_DURATION + ENTRY_DELAY));

        timeline.fromTo(phraseLines[toIndex],
          { y: '100%' },
          {
            y: '0%',
            duration: immediate ? 0.4 : ENTRY_DURATION,
            stagger: ENTRY_STAGGER,
            ease: 'power3.out'
          }, immediate ? 0.3 : (EXIT_DURATION + ENTRY_DELAY)
        );
      }
    };

    // Go to specific phrase
    const gotoSlide = (index: number, immediate = false) => {
      if (isAnimating && !immediate) return;

      const targetIndex = Math.max(0, Math.min(totalItems - 1, index));
      if (targetIndex === currentPhrase) return;

      transitionToPhrase(currentPhrase, targetIndex, immediate);
      currentPhrase = targetIndex;
    };

    // Jump to phrase without animation (for initial state)
    const jumpToPhrase = (index: number) => {
      currentPhrase = index;

      phraseElements.forEach((el, idx) => {
        if (idx === index) {
          gsap.set(el, { opacity: 1, visibility: 'visible' });
          if (phraseLines[idx]?.length) {
            gsap.set(phraseLines[idx], { y: '0%' });
          }
        } else {
          gsap.set(el, { opacity: 0, visibility: 'hidden' });
          if (phraseLines[idx]?.length) {
            gsap.set(phraseLines[idx], { y: '100%' });
          }
        }
      });
    };

    // Show content (fade in background + first phrase)
    const showContent = () => {
      if (background) {
        gsap.to(background, { opacity: 1, duration: FADE_DURATION, ease: 'power2.out' });
      }

      if (phraseElements[currentPhrase]) {
        gsap.set(phraseElements[currentPhrase], { visibility: 'visible' });
        gsap.to(phraseElements[currentPhrase], { opacity: 1, duration: FADE_DURATION, ease: 'power2.out' });

        if (phraseLines[currentPhrase]?.length) {
          gsap.fromTo(phraseLines[currentPhrase],
            { y: '100%' },
            {
              y: '0%',
              duration: ENTRY_DURATION,
              stagger: ENTRY_STAGGER,
              ease: 'power3.out',
              delay: 0.05
            }
          );
        }
      }
    };

    // Hide content (fade out everything)
    const hideContent = (onComplete?: () => void) => {
      const tl = gsap.timeline({ onComplete });

      if (background) {
        tl.to(background, { opacity: 0, duration: FADE_DURATION, ease: 'power2.in' }, 0);
      }

      phraseElements.forEach((el, idx) => {
        if (el) {
          tl.to(el, { opacity: 0, duration: FADE_DURATION, ease: 'power2.in' }, 0);
        }
        if (phraseLines[idx]?.length) {
          tl.to(phraseLines[idx], {
            y: '-100%',
            duration: EXIT_DURATION,
            ease: 'power2.in',
            stagger: EXIT_STAGGER
          }, 0);
        }
      });
    };

    // Fade out before exiting (for boundary exit)
    const fadeOutAndExit = (direction: 'down' | 'up') => {
      if (isAnimating || isFadedOut) return;
      isAnimating = true;

      const tl = gsap.timeline({
        onComplete: () => {
          isAnimating = false;
          isFadedOut = true;  // Mark as faded out so next scroll exits naturally
        }
      });

      if (background) {
        tl.to(background, { opacity: 0, duration: FADE_DURATION, ease: 'power2.in' }, 0);
      }

      const currentEl = phraseElements[currentPhrase];
      const currentLines = phraseLines[currentPhrase];

      if (currentEl) {
        tl.to(currentEl, { opacity: 0, duration: FADE_DURATION, ease: 'power2.in' }, 0);
      }
      if (currentLines?.length) {
        tl.to(currentLines, {
          y: direction === 'down' ? '-100%' : '100%',
          duration: EXIT_DURATION,
          ease: 'power2.in',
          stagger: EXIT_STAGGER
        }, 0);
      }
    };

    // Wheel handler - one scroll = one phrase change
    const handleWheel = (e: WheelEvent) => {
      if (!trigger.isActive) return;

      const scrollingDown = e.deltaY > 0;
      const atFirst = currentPhrase <= 0;
      const atLast = currentPhrase >= totalItems - 1;

      if (Math.abs(e.deltaY) < WHEEL_THRESHOLD) return;

      // If already faded out at boundary, let natural scroll exit
      if (isFadedOut) return;

      // At boundaries, trigger fade out first
      if (scrollingDown && atLast) {
        e.preventDefault();
        e.stopPropagation();
        fadeOutAndExit('down');
        return;
      }
      if (!scrollingDown && atFirst) {
        e.preventDefault();
        e.stopPropagation();
        fadeOutAndExit('up');
        return;
      }

      const now = Date.now();
      if (isAnimating || now - lastWheelTime < WHEEL_COOLDOWN_MS) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      lastWheelTime = now;

      const direction = scrollingDown ? 1 : -1;
      gotoSlide(currentPhrase + direction);
    };

    // Touch handlers
    const handleTouchStart = (e: TouchEvent) => {
      if (!trigger.isActive) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!trigger.isActive) return;
      // If faded out, let natural scroll happen
      if (isFadedOut) return;
      // Prevent default when active
      e.preventDefault();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!trigger.isActive || isAnimating) return;

      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStartY - touchEndY;
      const deltaX = touchStartX - touchEndX;

      const isVerticalSwipe = Math.abs(deltaY) > Math.abs(deltaX);

      if (isVerticalSwipe && Math.abs(deltaY) > SWIPE_THRESHOLD) {
        const direction = deltaY > 0 ? 1 : -1;
        const targetPhrase = currentPhrase + direction;
        const atFirst = currentPhrase <= 0;
        const atLast = currentPhrase >= totalItems - 1;

        // If faded out, let natural scroll exit
        if (isFadedOut) return;

        // At boundaries, trigger fade out
        if (direction > 0 && atLast) {
          fadeOutAndExit('down');
          return;
        }
        if (direction < 0 && atFirst) {
          fadeOutAndExit('up');
          return;
        }

        // Navigate to next phrase
        if (targetPhrase >= 0 && targetPhrase < totalItems) {
          gotoSlide(targetPhrase);
        }
      }
    };

    // Keyboard handler
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!trigger.isActive || isAnimating) return;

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

      // If faded out, let natural navigation happen
      if (isFadedOut) return;

      const targetPhrase = currentPhrase + direction;
      const atFirst = currentPhrase <= 0;
      const atLast = currentPhrase >= totalItems - 1;

      // At boundaries, trigger fade out
      if (direction > 0 && atLast) {
        e.preventDefault();
        fadeOutAndExit('down');
        return;
      }
      if (direction < 0 && atFirst) {
        e.preventDefault();
        fadeOutAndExit('up');
        return;
      }

      if (targetPhrase >= 0 && targetPhrase < totalItems) {
        e.preventDefault();
        gotoSlide(targetPhrase);
      }
    };

    const isMobile = window.innerWidth < 768;

    // Create ScrollTrigger with Vue pattern
    const trigger = ScrollTrigger.create({
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      pin: isMobile ? false : inner,
      pinSpacing: false,
      anticipatePin: 1,
      invalidateOnRefresh: true,

      onEnter: () => {
        isFadedOut = false;  // Reset fade state
        jumpToPhrase(0);
        showContent();
      },

      onLeave: () => {
        hideContent();
      },

      onEnterBack: () => {
        isFadedOut = false;  // Reset fade state
        jumpToPhrase(totalItems - 1);
        showContent();
      },

      onLeaveBack: () => {
        hideContent();
      }
    });

    // Check if already in viewport
    if (trigger.isActive) {
      jumpToPhrase(0);
      showContent();
    }

    // Add event listeners
    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      trigger.kill();
      splitInstances.forEach(split => split.revert());

      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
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
      style={{ height: sectionHeight, isolation: 'isolate' }}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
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
