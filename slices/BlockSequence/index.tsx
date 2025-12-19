'use client';

import React, { useRef, useMemo, useCallback, useId, useEffect } from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import RichText from '@/components/RichText';
import MediaRenderer from '@/components/MediaRenderer';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') gsap.registerPlugin(SplitText, ScrollTrigger);

const TIMING = { exit: 0.5, fade: 0.4, entry: 0.7, stagger: 0.05 };
const FONTS: Record<string, string> = { switzer: 'font-switzer', bamba: 'font-bamba-bold', averia: 'font-averia-serif-libre', inter: 'font-inter' };
const WEIGHTS: Record<string, string> = { normal: 'font-normal', bold: 'font-bold', light: 'font-light', medium: 'font-medium' };
const ALIGNS: Record<string, 'text-left' | 'text-center' | 'text-right'> = { left: 'text-left', center: 'text-center', right: 'text-right' };

interface SplitInstance { lines: HTMLElement[]; revert: () => void; }
interface PhraseItem {
  phrase: Content.BlockSequenceSliceDefaultPrimaryPhraseItem['phrase'];
  text_alignment?: string;
  font_family?: string;
  font_weight?: string;
  text_color?: string;
}

export type BlockSequenceProps = SliceComponentProps<Content.BlockSequenceSlice>;

const BlockSequence: React.FC<BlockSequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#ffffff';
  const instanceId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const phraseRefs = useRef<(HTMLDivElement | null)[]>([]);
  const splits = useRef<SplitInstance[]>([]);
  const lines = useRef<HTMLElement[][]>([]);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const ctx = useRef<gsap.Context | null>(null);

  const phrases = useMemo(() => (slice.primary.phrase as PhraseItem[] | undefined) || [], [slice.primary.phrase]);
  const count = phrases.length;
  const ready = useHydrationReady(count > 0);

  const isColor = slice.variation === 'default';
  const isMedia = slice.variation === 'mediaBackground';
  const isEmbed = slice.variation === 'embedBackground';

  const bgColor = isColor ? (slice.primary.background_color as string | null) : null;
  const media = isMedia ? slice.primary.background_media : null;
  const embedUrl = isEmbed ? (slice.primary.background_embed_url as string | null) : null;
  const hasMedia = (isMedia && isFilled.linkToMedia(media)) || (isEmbed && !!embedUrl);

  const killTl = useCallback(() => { tl.current?.kill(); tl.current = null; }, []);

  const hideAll = useCallback(() => {
    killTl();
    for (let i = 0; i < count; i++) {
      const el = phraseRefs.current[i];
      if (el) gsap.set(el, { opacity: 0, visibility: 'hidden' });
      if (lines.current[i]?.length) gsap.set(lines.current[i], { y: '100%' });
    }
  }, [count, killTl]);

  const showPhrase = useCallback((i: number, animate: boolean, done?: () => void) => {
    hideAll();
    const el = phraseRefs.current[i];
    const ln = lines.current[i];
    if (!el) { done?.(); return; }

    if (animate) {
      gsap.set(el, { visibility: 'visible', opacity: 0 });
      if (ln?.length) gsap.set(ln, { y: '100%' });
      tl.current = gsap.timeline({ onComplete: done });
      tl.current.to(el, { opacity: 1, duration: TIMING.fade, ease: 'power2.out' }, 0);
      if (ln?.length) tl.current.to(ln, { y: '0%', duration: TIMING.entry, stagger: TIMING.stagger, ease: 'power3.out' }, 0.05);
    } else {
      gsap.set(el, { opacity: 1, visibility: 'visible' });
      if (ln?.length) gsap.set(ln, { y: '0%' });
      done?.();
    }
  }, [hideAll]);

  const transition = useCallback((from: number, to: number, done: () => void) => {
    killTl();
    const fromEl = phraseRefs.current[from], fromLn = lines.current[from];
    const toEl = phraseRefs.current[to], toLn = lines.current[to];
    const down = to > from;

    tl.current = gsap.timeline({ onComplete: done });

    if (fromEl && fromLn?.length) {
      tl.current.to(fromLn, { y: down ? '-100%' : '100%', duration: TIMING.exit, ease: 'power2.in', stagger: TIMING.stagger }, 0);
      tl.current.to(fromEl, { opacity: 0, duration: TIMING.fade }, 0);
      tl.current.set(fromEl, { visibility: 'hidden' }, TIMING.exit);
    }

    if (toEl) {
      tl.current.set(toEl, { visibility: 'visible' }, TIMING.exit * 0.5);
      tl.current.to(toEl, { opacity: 1, duration: TIMING.fade }, TIMING.exit * 0.5);
      if (toLn?.length) tl.current.fromTo(toLn, { y: '100%' }, { y: '0%', duration: TIMING.entry, stagger: TIMING.stagger, ease: 'power3.out' }, TIMING.exit * 0.5);
    }
  }, [killTl]);

  const fadeIn = useCallback((from: 'top' | 'bottom') => {
    killTl();
    if (innerRef.current) gsap.killTweensOf(innerRef.current);
    if (bgRef.current) gsap.killTweensOf(bgRef.current);
    gsap.to(innerRef.current, { opacity: 1, duration: TIMING.fade, ease: 'power2.out' });
    if (bgRef.current) gsap.to(bgRef.current, { opacity: 1, duration: TIMING.fade, ease: 'power2.out' });
    const startIdx = from === 'top' ? 0 : count - 1;
    showPhrase(startIdx, true);
  }, [showPhrase, count, killTl]);

  const fadeOut = useCallback((_direction: 'forward' | 'backward', _currentIdx: number, done: () => void) => {
    killTl();
    if (innerRef.current) gsap.killTweensOf(innerRef.current);
    if (bgRef.current) gsap.killTweensOf(bgRef.current);
    const timeline = gsap.timeline({ onComplete: done });
    timeline.to(innerRef.current, { opacity: 0, duration: TIMING.fade, ease: 'power2.in' }, 0);
    if (bgRef.current) timeline.to(bgRef.current, { opacity: 0, duration: TIMING.fade, ease: 'power2.in' }, 0);
  }, [killTl]);

  const { currentIndex, setAnimating, setCurrentIndex } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems: count,
    onNavigate: (idx) => {
      setAnimating(true);
      transition(currentIndex.current, idx, () => setAnimating(false));
      setCurrentIndex(idx);
    },
    onFadeIn: fadeIn,
    onFadeOut: fadeOut,
    enabled: ready && count > 0,
  });

  useEffect(() => {
    if (!ready || !count || !containerRef.current) return;

    ctx.current = gsap.context(() => {
      splits.current = [];
      lines.current = [];

      for (let i = 0; i < count; i++) {
        const el = phraseRefs.current[i];
        if (!el) { lines.current[i] = []; continue; }

        const allLines: HTMLElement[] = [];
        el.querySelectorAll('h1, h2, h3, h4, h5, h6, p').forEach(txt => {
          const split = new SplitText(txt, { type: 'lines', mask: 'lines', linesClass: `line-${instanceId.replace(/:/g, '')}-++` }) as unknown as SplitInstance;
          splits.current.push(split);
          allLines.push(...split.lines);
        });

        lines.current[i] = allLines;
        gsap.set(allLines, { y: '100%' });
        gsap.set(el, { opacity: 0, visibility: 'hidden' });
      }

      gsap.set(innerRef.current, { opacity: 0 });
      if (bgRef.current) gsap.set(bgRef.current, { opacity: 0 });
    }, containerRef);

    return () => {
      killTl();
      splits.current.forEach(s => s.revert());
      splits.current = [];
      lines.current = [];
      ctx.current?.revert();
      ctx.current = null;
    };
  }, [ready, count, killTl, instanceId]);

  if (!phrases.length) return null;

  return (
    <section ref={containerRef} className="relative w-full bg-black" style={{ height: '200vh', isolation: 'isolate' }} data-slice-type={slice.slice_type} data-slice-variation={slice.variation}>
      <div ref={innerRef} className="relative w-full overflow-hidden opacity-0" style={{ backgroundColor: bgColor || 'transparent', height: '100dvh' }}>
        {hasMedia && (
          <div ref={bgRef} className="absolute inset-0 w-full h-full opacity-0 z-0">
            {isMedia && isFilled.linkToMedia(media) ? (
              <>
                <MediaRenderer mediaSource={media} mediaVariant="media" className="w-full h-full object-cover" containerClassName="absolute inset-0 w-full h-full" />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : isEmbed && embedUrl ? (
              <>
                <MediaRenderer embedUrl={embedUrl} mediaVariant="embed" className="w-full h-full" containerClassName="absolute inset-0 w-full h-full" />
                <div className="absolute inset-0 bg-black/30" />
              </>
            ) : null}
          </div>
        )}
        <div className="relative w-full h-full z-10">
          {phrases.map((item, i) => {
            const align = (item.text_alignment as string) || 'center';
            const font = (item.font_family as string) || 'switzer';
            const weight = (item.font_weight as string) || 'normal';
            const color = (item.text_color as string) || mainColor;

            return (
              <div key={i} ref={el => { phraseRefs.current[i] = el; }} className="absolute inset-0 w-full h-full flex items-center justify-center pointer-events-none opacity-0 invisible" data-phrase-index={i}>
                <div className={`max-w-6xl mx-auto px-8 md:px-12 lg:px-16 ${WEIGHTS[weight] || 'font-normal'}`}>
                  <RichText field={item.phrase} config={{ textColor: color, textAlign: ALIGNS[align] || 'text-center', animated: false, maxWidth: '100%', headingFont: FONTS[font] || 'font-switzer', bodyFont: FONTS[font] || 'font-switzer' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BlockSequence;
