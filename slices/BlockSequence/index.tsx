'use client';

import React, { useRef, useMemo, useId } from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import RichText from '@/components/RichText';
import MediaRenderer from '@/components/MediaRenderer';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import useWindowSize from '@/hooks/useWindowSize';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

const ANIMATION = {
  EXIT_DURATION: 0.6,
  EXIT_STAGGER: 0.04,
  FADE_DURATION: 0.5,
  ENTRY_DURATION: 0.8,
  ENTRY_STAGGER: 0.08,
  SECTION_FADE_DURATION: 0.8,
};

const INTERACTION = {
  WHEEL_THRESHOLD: 10,
  WHEEL_COOLDOWN_MS: 100,
  SWIPE_THRESHOLD: 30,
};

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

const FONT_MAP: Record<string, string> = {
  'switzer': 'font-switzer',
  'bamba': 'font-bamba-bold',
  'averia': 'font-averia-serif-libre',
  'inter': 'font-inter'
};

const WEIGHT_MAP: Record<string, string> = {
  'normal': 'font-normal',
  'bold': 'font-bold',
  'light': 'font-light',
  'medium': 'font-medium'
};

const ALIGN_MAP: Record<string, 'text-left' | 'text-center' | 'text-right'> = {
  'left': 'text-left',
  'center': 'text-center',
  'right': 'text-right'
};

interface PhraseItemProps {
  item: PhraseItem;
  index: number;
  itemRef: (el: HTMLDivElement | null) => void;
  mainColor?: string;
}

const PhraseItem: React.FC<PhraseItemProps> = ({ item, itemRef, mainColor = '#ffffff', index }) => {
  const alignment = item.text_alignment as string || 'center';
  const fontFamily = item.font_family as string || 'switzer';
  const fontWeight = item.font_weight as string || 'normal';
  const textColor = item.text_color as string || mainColor;

  return (
    <div ref={itemRef} className="absolute inset-0 w-full h-full flex items-center justify-center pointer-events-none opacity-0" data-phrase-index={index}>
      <div className={`max-w-6xl mx-auto px-8 md:px-12 lg:px-16 ${WEIGHT_MAP[fontWeight] || 'font-normal'}`}>
        <RichText
          field={item.phrase}
          config={{
            textColor,
            textAlign: ALIGN_MAP[alignment] || 'text-center',
            animated: false,
            maxWidth: '100%',
            headingFont: FONT_MAP[fontFamily] || 'font-switzer',
            bodyFont: FONT_MAP[fontFamily] || 'font-switzer',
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

  const { windowWidth } = useWindowSize();
  const isMobile = windowWidth < 768;
  const uniqueId = useId();

  const phrases = slice.primary.phrase as PhraseItem[] | undefined;
  const phraseTexts = useMemo(() => phrases || [], [phrases]);
  const totalItems = phraseTexts.length;
  // For discrete navigation, we only need minimal scroll distance: 100vh content + 100vh exit buffer
  const sectionHeight = '200vh';

  const isColorBackground = slice.variation === 'default';
  const isMediaBackground = slice.variation === 'mediaBackground';
  const isEmbedBackground = slice.variation === 'embedBackground';

  const backgroundColor = isColorBackground ? (slice.primary.background_color as string | null) : null;
  const backgroundMedia = isMediaBackground ? slice.primary.background_media : null;
  const backgroundEmbedUrl = isEmbedBackground ? (slice.primary.background_embed_url as string | null) : null;

  const getBackgroundStyles = (): React.CSSProperties => {
    if (isColorBackground && backgroundColor) return { backgroundColor };
    return { backgroundColor: 'transparent' };
  };

  const shouldRenderMedia = useMemo(() => {
    return (isMediaBackground && isFilled.linkToMedia(backgroundMedia)) || (isEmbedBackground && backgroundEmbedUrl);
  }, [isMediaBackground, isEmbedBackground, backgroundMedia, backgroundEmbedUrl]);

  useGSAP(() => {
    if (!totalItems || !containerRef.current || !innerRef.current) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const background = backgroundRef.current;
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];

    if (!phraseElements.length) return;

    // Check if previous sibling is also a BlockSequence
    const prevSibling = container.previousElementSibling;
    const isPrevBlockSequence = prevSibling?.getAttribute('data-slice-type') === 'block_sequence';

    // Set initial state - section starts invisible (unless following another BlockSequence)
    gsap.set(inner, { opacity: isPrevBlockSequence ? 1 : 0 });
    if (background) gsap.set(background, { opacity: 0 });

    const splitInstances: SplitTextInstance[] = [];
    const phraseLines: HTMLElement[][] = [];

    phraseElements.forEach((el, index) => {
      if (!el) return;
      const textElements = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
      const allLines: HTMLElement[] = [];

      textElements.forEach(textEl => {
        const split = new SplitText(textEl, { type: 'lines', mask: 'lines', linesClass: 'line++' }) as unknown as SplitTextInstance;
        splitInstances.push(split);
        allLines.push(...split.lines);
      });

      phraseLines[index] = allLines;
      gsap.set(allLines, { y: '100%' });
      gsap.set(el, { opacity: 0, visibility: 'hidden' });
    });

    let currentPhrase = 0;
    let isAnimating = false;
    let lastWheelTime = 0;
    let touchStartY = 0;
    let touchStartX = 0;

    const transitionToPhrase = (fromIndex: number, toIndex: number, immediate = false) => {
      if (isAnimating && !immediate) return;
      if (fromIndex === toIndex) return;

      isAnimating = true;
      const scrollingDown = toIndex > fromIndex;
      const tl = gsap.timeline({
        onComplete: () => {
          isAnimating = false;
          if (phraseLines[fromIndex]?.length) gsap.set(phraseLines[fromIndex], { y: '100%' });
        }
      });

      if (phraseElements[fromIndex] && phraseLines[fromIndex]) {
        tl.to(phraseLines[fromIndex], { y: scrollingDown ? '-100%' : '100%', duration: immediate ? 0.3 : ANIMATION.EXIT_DURATION, ease: 'power2.in', stagger: ANIMATION.EXIT_STAGGER }, 0);
        tl.to(phraseElements[fromIndex], { opacity: 0, duration: immediate ? 0.2 : ANIMATION.FADE_DURATION }, 0);
        tl.set(phraseElements[fromIndex], { visibility: 'hidden' }, immediate ? 0.3 : ANIMATION.EXIT_DURATION);
      }

      if (phraseElements[toIndex] && phraseLines[toIndex]) {
        tl.set(phraseElements[toIndex], { visibility: 'visible' }, immediate ? 0.3 : ANIMATION.EXIT_DURATION);
        tl.to(phraseElements[toIndex], { opacity: 1, duration: immediate ? 0.2 : ANIMATION.FADE_DURATION }, immediate ? 0.3 : ANIMATION.EXIT_DURATION);
        tl.fromTo(phraseLines[toIndex], { y: '100%' }, { y: '0%', duration: immediate ? 0.4 : ANIMATION.ENTRY_DURATION, stagger: ANIMATION.ENTRY_STAGGER, ease: 'power3.out' }, immediate ? 0.3 : ANIMATION.EXIT_DURATION);
      }
    };

    const gotoSlide = (index: number, immediate = false) => {
      if (isAnimating && !immediate) return;
      const targetIndex = Math.max(0, Math.min(totalItems - 1, index));
      if (targetIndex === currentPhrase) return;
      transitionToPhrase(currentPhrase, targetIndex, immediate);
      currentPhrase = targetIndex;
    };

    const jumpToPhrase = (index: number) => {
      currentPhrase = index;
      phraseElements.forEach((el, idx) => {
        if (idx === index) {
          gsap.set(el, { opacity: 1, visibility: 'visible' });
          if (phraseLines[idx]?.length) gsap.set(phraseLines[idx], { y: '0%' });
        } else {
          gsap.set(el, { opacity: 0, visibility: 'hidden' });
          if (phraseLines[idx]?.length) gsap.set(phraseLines[idx], { y: '100%' });
        }
      });
    };

    // Check if next sibling is also a BlockSequence (for fade out decision)
    const nextSibling = container.nextElementSibling;
    const isNextBlockSequence = nextSibling?.getAttribute('data-slice-type') === 'block_sequence';

    const fadeInSection = (onComplete?: () => void) => {
      // Skip fade in if previous sibling is BlockSequence
      if (isPrevBlockSequence) {
        if (onComplete) onComplete();
        return;
      }
      gsap.to(inner, {
        opacity: 1,
        duration: ANIMATION.SECTION_FADE_DURATION,
        ease: 'power2.out',
        onComplete
      });
    };

    const fadeOutSection = (onComplete?: () => void) => {
      // Skip fade out if next sibling is BlockSequence
      if (isNextBlockSequence) {
        if (onComplete) onComplete();
        return;
      }
      gsap.to(inner, {
        opacity: 0,
        duration: ANIMATION.SECTION_FADE_DURATION,
        ease: 'power2.in',
        onComplete
      });
    };

    const showContent = (skipSectionFade = false) => {
      // Fade in the section first (if not skipped)
      if (!skipSectionFade && !isPrevBlockSequence) {
        fadeInSection();
      }
      if (background) gsap.to(background, { opacity: 1, duration: ANIMATION.FADE_DURATION, ease: 'power2.out' });
      if (phraseElements[currentPhrase]) {
        gsap.set(phraseElements[currentPhrase], { visibility: 'visible' });
        gsap.to(phraseElements[currentPhrase], { opacity: 1, duration: ANIMATION.FADE_DURATION, ease: 'power2.out' });
        if (phraseLines[currentPhrase]?.length) {
          gsap.fromTo(phraseLines[currentPhrase], { y: '100%' }, { y: '0%', duration: ANIMATION.ENTRY_DURATION, stagger: ANIMATION.ENTRY_STAGGER, ease: 'power3.out', delay: 0.05 });
        }
      }
    };

    const hideContent = (onComplete?: () => void, direction: 'down' | 'up' = 'down') => {
      const tl = gsap.timeline({
        onComplete: () => {
          // Fade out the section after content is hidden
          if (direction === 'down' && !isNextBlockSequence) {
            fadeOutSection(onComplete);
          } else if (direction === 'up' && !isPrevBlockSequence) {
            fadeOutSection(onComplete);
          } else if (onComplete) {
            onComplete();
          }
        }
      });
      if (background) tl.to(background, { opacity: 0, duration: ANIMATION.FADE_DURATION, ease: 'power2.in' }, 0);
      phraseElements.forEach((el, idx) => {
        if (el) tl.to(el, { opacity: 0, duration: ANIMATION.FADE_DURATION, ease: 'power2.in' }, 0);
        if (phraseLines[idx]?.length) tl.to(phraseLines[idx], { y: direction === 'down' ? '-100%' : '100%', duration: ANIMATION.EXIT_DURATION, ease: 'power2.in', stagger: ANIMATION.EXIT_STAGGER }, 0);
      });
    };

    const handleWheel = (e: WheelEvent) => {
      if (!trigger.isActive) return;

      const scrollingDown = e.deltaY > 0;
      const atFirst = currentPhrase <= 0;
      const atLast = currentPhrase >= totalItems - 1;

      if (Math.abs(e.deltaY) < INTERACTION.WHEEL_THRESHOLD) return;

      // Allow native scroll at boundaries - let ScrollTrigger handle exit
      if ((atFirst && !scrollingDown) || (atLast && scrollingDown)) {
        return; // Don't prevent default, allow native scroll
      }

      const now = Date.now();
      if (isAnimating || now - lastWheelTime < INTERACTION.WHEEL_COOLDOWN_MS) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      lastWheelTime = now;
      gotoSlide(currentPhrase + (scrollingDown ? 1 : -1));
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!trigger.isActive) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!trigger.isActive) return;
      // Only prevent default when in the middle of the sequence
      const atFirst = currentPhrase <= 0;
      const atLast = currentPhrase >= totalItems - 1;
      if (!atFirst && !atLast) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!trigger.isActive || isAnimating) return;

      const deltaY = touchStartY - e.changedTouches[0].clientY;
      const deltaX = touchStartX - e.changedTouches[0].clientX;

      if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > INTERACTION.SWIPE_THRESHOLD) {
        const direction = deltaY > 0 ? 1 : -1;
        const atFirst = currentPhrase <= 0;
        const atLast = currentPhrase >= totalItems - 1;

        // Allow native scroll at boundaries
        if ((direction < 0 && atFirst) || (direction > 0 && atLast)) {
          return;
        }

        const targetPhrase = currentPhrase + direction;
        if (targetPhrase >= 0 && targetPhrase < totalItems) gotoSlide(targetPhrase);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!trigger.isActive || isAnimating) return;

      const keyMap: Record<string, number> = { 'ArrowDown': 1, 'PageDown': 1, 'ArrowUp': -1, 'PageUp': -1, 'ArrowRight': 1, 'ArrowLeft': -1 };
      const direction = keyMap[e.key];
      if (!direction) return;

      const atFirst = currentPhrase <= 0;
      const atLast = currentPhrase >= totalItems - 1;

      // Allow native behavior at boundaries
      if ((direction > 0 && atLast) || (direction < 0 && atFirst)) {
        return;
      }

      const targetPhrase = currentPhrase + direction;
      if (targetPhrase >= 0 && targetPhrase < totalItems) {
        e.preventDefault();
        gotoSlide(targetPhrase);
      }
    };

    const trigger = ScrollTrigger.create({
      id: uniqueId,
      trigger: container,
      start: "top top",
      end: "bottom bottom",
      pin: isMobile ? false : inner,
      pinSpacing: false,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onEnter: () => { jumpToPhrase(0); showContent(); },
      onLeave: () => { hideContent(undefined, 'down'); },
      onEnterBack: () => { jumpToPhrase(totalItems - 1); showContent(); },
      onLeaveBack: () => { hideContent(undefined, 'up'); }
    });

    if (trigger.isActive) {
      // If already active on mount, set section visible immediately
      gsap.set(inner, { opacity: 1 });
      jumpToPhrase(0);
      showContent(true); // Skip section fade since we're already visible
    }

    // Refresh all ScrollTriggers after mount to ensure proper positioning with multiple instances
    setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 100);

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
  }, { scope: containerRef, dependencies: [totalItems, isMobile, uniqueId] });

  if (!phraseTexts.length) return null;

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-black"
      style={{ height: sectionHeight, isolation: 'isolate' }}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-scroll-trigger-id={uniqueId}
    >
      <div ref={innerRef} className="relative w-full h-screen overflow-hidden" style={getBackgroundStyles()}>
        {shouldRenderMedia && (
          <div ref={backgroundRef} className="absolute inset-0 w-full h-full opacity-0 z-0">
            {isMediaBackground && isFilled.linkToMedia(backgroundMedia) ? (
              <>
                <MediaRenderer mediaSource={backgroundMedia} mediaVariant="media" className="w-full h-full object-cover" containerClassName="absolute inset-0 w-full h-full" />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : isEmbedBackground && backgroundEmbedUrl ? (
              <>
                <MediaRenderer embedUrl={backgroundEmbedUrl} mediaVariant="embed" className="w-full h-full" containerClassName="absolute inset-0 w-full h-full" />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : null}
          </div>
        )}

        <div className="relative w-full h-full z-10">
          {phraseTexts.map((item, index) => (
            <PhraseItem key={index} item={item} index={index} itemRef={(el) => { phraseRefs.current[index] = el; }} mainColor={mainColor} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default BlockSequence;
