'use client';

import React, { useRef, useMemo, useCallback, useState, useEffect } from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import RichText from '@/components/RichText';
import MediaRenderer from '@/components/MediaRenderer';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import usePinnedScroll from '@/hooks/usePinnedScroll';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(SplitText);
}

const ANIMATION = {
  EXIT_DURATION: 0.6,
  EXIT_STAGGER: 0.04,
  FADE_DURATION: 0.5,
  ENTRY_DURATION: 0.8,
  ENTRY_STAGGER: 0.08,
  SECTION_FADE_DURATION: 0.8,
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

const PhraseItem: React.FC<{
  item: PhraseItem;
  index: number;
  itemRef: (el: HTMLDivElement | null) => void;
  mainColor?: string;
}> = ({ item, itemRef, mainColor = '#ffffff', index }) => {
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
  const splitInstancesRef = useRef<SplitTextInstance[]>([]);
  const phraseLinesRef = useRef<HTMLElement[][]>([]);

  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const timer = requestAnimationFrame(() => setIsReady(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  const phrases = slice.primary.phrase as PhraseItem[] | undefined;
  const phraseTexts = useMemo(() => phrases || [], [phrases]);
  const totalItems = phraseTexts.length;

  const isColorBackground = slice.variation === 'default';
  const isMediaBackground = slice.variation === 'mediaBackground';
  const isEmbedBackground = slice.variation === 'embedBackground';

  const backgroundColor = isColorBackground ? (slice.primary.background_color as string | null) : null;
  const backgroundMedia = isMediaBackground ? slice.primary.background_media : null;
  const backgroundEmbedUrl = isEmbedBackground ? (slice.primary.background_embed_url as string | null) : null;

  const shouldRenderMedia = useMemo(() => {
    return (isMediaBackground && isFilled.linkToMedia(backgroundMedia)) || (isEmbedBackground && backgroundEmbedUrl);
  }, [isMediaBackground, isEmbedBackground, backgroundMedia, backgroundEmbedUrl]);

  const getBackgroundStyles = (): React.CSSProperties => {
    if (isColorBackground && backgroundColor) return { backgroundColor };
    return { backgroundColor: 'transparent' };
  };

  // Animation helpers
  const transitionToPhrase = useCallback((fromIndex: number, toIndex: number, onComplete: () => void) => {
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];
    const phraseLines = phraseLinesRef.current;
    const scrollingDown = toIndex > fromIndex;

    const tl = gsap.timeline({
      onComplete: () => {
        onComplete();
        if (phraseLines[fromIndex]?.length) gsap.set(phraseLines[fromIndex], { y: '100%' });
      }
    });

    if (phraseElements[fromIndex] && phraseLines[fromIndex]) {
      tl.to(phraseLines[fromIndex], { y: scrollingDown ? '-100%' : '100%', duration: ANIMATION.EXIT_DURATION, ease: 'power2.in', stagger: ANIMATION.EXIT_STAGGER }, 0);
      tl.to(phraseElements[fromIndex], { opacity: 0, duration: ANIMATION.FADE_DURATION }, 0);
      tl.set(phraseElements[fromIndex], { visibility: 'hidden' }, ANIMATION.EXIT_DURATION);
    }

    if (phraseElements[toIndex] && phraseLines[toIndex]) {
      tl.set(phraseElements[toIndex], { visibility: 'visible' }, ANIMATION.EXIT_DURATION);
      tl.to(phraseElements[toIndex], { opacity: 1, duration: ANIMATION.FADE_DURATION }, ANIMATION.EXIT_DURATION);
      tl.fromTo(phraseLines[toIndex], { y: '100%' }, { y: '0%', duration: ANIMATION.ENTRY_DURATION, stagger: ANIMATION.ENTRY_STAGGER, ease: 'power3.out' }, ANIMATION.EXIT_DURATION);
    }
  }, []);

  const jumpToPhrase = useCallback((index: number) => {
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];
    const phraseLines = phraseLinesRef.current;

    phraseElements.forEach((el, idx) => {
      if (idx === index) {
        gsap.set(el, { opacity: 1, visibility: 'visible' });
        if (phraseLines[idx]?.length) gsap.set(phraseLines[idx], { y: '0%' });
      } else {
        gsap.set(el, { opacity: 0, visibility: 'hidden' });
        if (phraseLines[idx]?.length) gsap.set(phraseLines[idx], { y: '100%' });
      }
    });
  }, []);

  const showContent = useCallback((index: number) => {
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];
    const phraseLines = phraseLinesRef.current;
    const background = backgroundRef.current;

    gsap.to(innerRef.current, { opacity: 1, duration: ANIMATION.SECTION_FADE_DURATION, ease: 'power2.out' });
    if (background) gsap.to(background, { opacity: 1, duration: ANIMATION.FADE_DURATION, ease: 'power2.out' });

    if (phraseElements[index]) {
      gsap.set(phraseElements[index], { visibility: 'visible' });
      gsap.to(phraseElements[index], { opacity: 1, duration: ANIMATION.FADE_DURATION, ease: 'power2.out' });
      if (phraseLines[index]?.length) {
        gsap.fromTo(phraseLines[index], { y: '100%' }, { y: '0%', duration: ANIMATION.ENTRY_DURATION, stagger: ANIMATION.ENTRY_STAGGER, ease: 'power3.out', delay: 0.05 });
      }
    }
  }, []);

  const hideContent = useCallback((direction: 'down' | 'up') => {
    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];
    const phraseLines = phraseLinesRef.current;
    const background = backgroundRef.current;

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.to(innerRef.current, { opacity: 0, duration: ANIMATION.SECTION_FADE_DURATION, ease: 'power2.in' });
      }
    });

    if (background) tl.to(background, { opacity: 0, duration: ANIMATION.FADE_DURATION, ease: 'power2.in' }, 0);
    phraseElements.forEach((el, idx) => {
      if (el) tl.to(el, { opacity: 0, duration: ANIMATION.FADE_DURATION, ease: 'power2.in' }, 0);
      if (phraseLines[idx]?.length) tl.to(phraseLines[idx], { y: direction === 'down' ? '-100%' : '100%', duration: ANIMATION.EXIT_DURATION, ease: 'power2.in', stagger: ANIMATION.EXIT_STAGGER }, 0);
    });
  }, []);

  // Navigation handler
  const handleNavigate = useCallback((targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= totalItems) return;
    setAnimating(true);
    transitionToPhrase(currentIndex.current, targetIndex, () => setAnimating(false));
    setCurrentIndex(targetIndex);
  }, [totalItems, transitionToPhrase]);

  // Use the shared hook
  const { currentIndex, setAnimating, setCurrentIndex } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems,
    onNavigate: handleNavigate,
    onEnter: () => {
      setCurrentIndex(0);
      jumpToPhrase(0);
      showContent(0);
    },
    onLeave: () => hideContent('down'),
    onEnterBack: () => {
      setCurrentIndex(totalItems - 1);
      jumpToPhrase(totalItems - 1);
      showContent(totalItems - 1);
    },
    onLeaveBack: () => hideContent('up'),
    enabled: isReady && totalItems > 0,
  });

  // Initialize SplitText
  useGSAP(() => {
    if (!isReady || !totalItems) return;

    const phraseElements = phraseRefs.current.filter(Boolean) as HTMLDivElement[];
    splitInstancesRef.current = [];
    phraseLinesRef.current = [];

    phraseElements.forEach((el, index) => {
      const textElements = el.querySelectorAll('h1, h2, h3, h4, h5, h6, p');
      const allLines: HTMLElement[] = [];

      textElements.forEach(textEl => {
        const split = new SplitText(textEl, { type: 'lines', mask: 'lines', linesClass: 'line++' }) as unknown as SplitTextInstance;
        splitInstancesRef.current.push(split);
        allLines.push(...split.lines);
      });

      phraseLinesRef.current[index] = allLines;
      gsap.set(allLines, { y: '100%' });
      gsap.set(el, { opacity: 0, visibility: 'hidden' });
    });

    gsap.set(innerRef.current, { opacity: 0 });
    if (backgroundRef.current) gsap.set(backgroundRef.current, { opacity: 0 });

    return () => {
      splitInstancesRef.current.forEach(split => split.revert());
    };
  }, { scope: containerRef, dependencies: [isReady, totalItems] });

  if (!phraseTexts.length) return null;

  return (
    <section
      ref={containerRef}
      className="relative w-full bg-black"
      style={{ height: '200vh', isolation: 'isolate' }}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
    >
      <div ref={innerRef} className="relative w-full overflow-hidden" style={{ ...getBackgroundStyles(), height: '100dvh' }}>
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
