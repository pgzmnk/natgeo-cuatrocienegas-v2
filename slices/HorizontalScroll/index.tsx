'use client';

import { FC, useRef, useCallback } from "react";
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
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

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

const FONTS = { switzer: 'font-switzer', bamba: 'font-bamba-bold', averia: 'font-averia-serif-libre', inter: 'font-inter' } as const;
const WEIGHTS = { normal: 'font-normal', bold: 'font-bold', light: 'font-light', medium: 'font-medium' } as const;
const ALIGNS = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;
const MOBILE_WIDTH = 56;

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const lineContainerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const timeline = slice.primary.timeline as TimelineItem[] | undefined;
  const count = timeline?.length || 0;
  const ready = useHydrationReady(count > 0);

  const updateIndicators = useCallback((idx: number) => {
    const i = Math.max(0, Math.min(count - 1, idx));

    if (lineRef.current) gsap.to(lineRef.current, { scaleX: i / Math.max(1, count - 1), duration: 0.3, ease: 'power2.out', overwrite: true });
    if (mobileTrackRef.current) gsap.to(mobileTrackRef.current, { x: -i * MOBILE_WIDTH, duration: 0.35, ease: 'power2.out', overwrite: true });

    document.querySelectorAll('[data-mobile-year]').forEach((el, j) => {
      const active = j === i, dist = Math.abs(i - j);
      gsap.to(el, { opacity: active ? 1 : dist === 1 ? 0.6 : dist === 2 ? 0.3 : 0, scale: active ? 1.15 : dist === 1 ? 0.9 : 0.75, duration: 0.3, ease: 'power2.out', overwrite: true });
    });

    document.querySelectorAll('[data-desktop-year]').forEach((el, j) => {
      const active = j === i, dist = Math.abs(i - j);
      gsap.to(el, { opacity: active ? 1 : dist <= 1 ? 0.7 : 0.4, scale: active ? 1 : 0.75, duration: 0.25, ease: 'power2.out', overwrite: true });
    });
  }, [count]);

  const goTo = useCallback((idx: number, animate = true, done?: () => void) => {
    if (!slidesRef.current) { done?.(); return; }
    const i = Math.max(0, Math.min(count - 1, idx));

    if (animate) {
      gsap.to(slidesRef.current, { x: -i * window.innerWidth, duration: 0.45, ease: 'power2.out', onComplete: done });
    } else {
      gsap.set(slidesRef.current, { x: -i * window.innerWidth });
      done?.();
    }
    updateIndicators(i);
  }, [count, updateIndicators]);

  const { currentIndex, setCurrentIndex, setAnimating } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems: count, // Just the real slides, no virtual exit
    onNavigate: (idx) => {
      // Simple slide navigation
      setAnimating(true);
      goTo(idx, true, () => setAnimating(false));
      setCurrentIndex(idx);
    },
    onEnter: () => {
      // Entering from top - fade in from black
      gsap.set(overlayRef.current, { opacity: 1 });
      setCurrentIndex(0);
      goTo(0, false);
      setAnimating(true);
      gsap.to(overlayRef.current, { opacity: 0, duration: 0.35, ease: 'power2.out', onComplete: () => setAnimating(false) });
    },
    onLeave: () => {
      // Leaving at bottom - fade to black
      gsap.to(overlayRef.current, { opacity: 1, duration: 0.3, ease: 'power2.in' });
    },
    onEnterBack: () => {
      // Entering from bottom - fade in from black
      gsap.set(overlayRef.current, { opacity: 1 });
      setCurrentIndex(count - 1);
      goTo(count - 1, false);
      setAnimating(true);
      gsap.to(overlayRef.current, { opacity: 0, duration: 0.35, ease: 'power2.out', onComplete: () => setAnimating(false) });
    },
    onLeaveBack: () => {
      // Leaving at top - fade to black
      gsap.to(overlayRef.current, { opacity: 1, duration: 0.3, ease: 'power2.in' });
    },
    enabled: ready && count > 0,
    swipeDirection: 'both',
  });

  const onYearClick = useCallback((idx: number) => {
    if (currentIndex.current === idx) return;
    setAnimating(true);
    goTo(idx, true, () => setAnimating(false));
    setCurrentIndex(idx);
  }, [goTo, setAnimating, setCurrentIndex, currentIndex]);

  useGSAP(() => {
    if (!ready || !count) return;

    gsap.set(overlayRef.current, { opacity: 1 });
    gsap.set(slidesRef.current, { x: 0 });
    gsap.set(lineRef.current, { scaleX: 0 });
    gsap.set(mobileTrackRef.current, { x: 0 });

    document.querySelectorAll('[data-mobile-year]').forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : i <= 2 ? 0.3 : 0, scale: i === 0 ? 1.15 : 0.75 }));
    document.querySelectorAll('[data-desktop-year]').forEach((el, i) => gsap.set(el, { opacity: i === 0 ? 1 : 0.4, scale: i === 0 ? 1 : 0.75 }));

    ScrollTrigger.refresh();
  }, { scope: containerRef, dependencies: [ready, count] });

  if (!timeline?.length) return null;

  return (
    <section ref={containerRef} className="relative w-full bg-black" data-slice-type={slice.slice_type} style={{ height: '200vh', isolation: 'isolate' }}>
      <div ref={innerRef} className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
        {/* Black overlay for fade in/out effect */}
        <div ref={overlayRef} className="absolute inset-0 bg-black z-50 pointer-events-none" style={{ opacity: 1 }} />

        <div ref={mobileRef} className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none lg:hidden">
          <div className="relative overflow-hidden" style={{ width: MOBILE_WIDTH * 5 }}>
            <div ref={mobileTrackRef} className="flex" style={{ marginLeft: MOBILE_WIDTH * 2 }}>
              {timeline.map((item, i) => (
                <div key={i} data-mobile-year className="flex-shrink-0 flex items-center justify-center origin-center" style={{ width: MOBILE_WIDTH }}>
                  <span className="block font-bold text-white tracking-wide whitespace-nowrap text-center text-xs sm:text-sm shadow-text tabular-nums">{item.year}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div ref={desktopRef} className="hidden lg:block fixed left-6 xl:left-10 2xl:left-12 top-24 xl:top-26 z-30 select-none">
          <div className="flex flex-col gap-2 lg:gap-3">
            {timeline.map((item, i) => (
              <div key={i} data-desktop-year onClick={() => onYearClick(i)} className="relative origin-left cursor-pointer pointer-events-auto transition-opacity hover:opacity-70">
                <span className="block font-bold text-white tracking-wider whitespace-nowrap text-base lg:text-lg xl:text-xl shadow-text tabular-nums">{item.year}</span>
              </div>
            ))}
          </div>
        </div>

        <div ref={lineContainerRef} className="absolute top-1/2 left-0 w-full h-px transform -translate-y-1/2 z-0 hidden sm:block pointer-events-none">
          <div className="absolute inset-0 bg-white/30" />
          <div ref={lineRef} className="relative h-full bg-white origin-left scale-x-0" />
        </div>

        <div ref={slidesRef} className="flex h-full relative z-10" style={{ width: `${count * 100}vw` }}>
          {timeline.map((item, i) => {
            const subAlign = ALIGNS[item.year_subtitle_alignment as keyof typeof ALIGNS] || 'text-center';
            const subFont = FONTS[item.year_subtitle_font_family as keyof typeof FONTS] || 'font-switzer';
            const subWeight = WEIGHTS[item.year_subtitle_font_weight as keyof typeof WEIGHTS] || 'font-medium';
            const descAlign = ALIGNS[item.description_alignment as keyof typeof ALIGNS] || 'text-center';
            const descFont = FONTS[item.description_font_family as keyof typeof FONTS] || 'font-inter';
            const descWeight = WEIGHTS[item.description_font_weight as keyof typeof WEIGHTS] || 'font-normal';

            let href: string | null = null;
            if (isFilled.link(item.article_link) && item.article_link) {
              if ('uid' in item.article_link && item.article_link.uid && 'lang' in item.article_link) {
                const locale = (item.article_link.lang as string).split('-')[0] as SimpleLocale;
                href = `/${locale}/${getLocalizedSection('articles', locale)}/${item.article_link.uid}`;
              } else if ('url' in item.article_link) {
                href = item.article_link.url as string;
              }
            }

            const mobile = (
              <div className="w-full flex flex-col items-end justify-end gap-4 sm:gap-6 h-full lg:hidden">
                {item.image?.url && (
                  <div className="relative flex-shrink-0 w-full" style={{ maxHeight: '45vh' }}>
                    <PrismicNextImage field={item.image} width={800} height={600} className="w-full h-auto max-h-[45vh] object-contain" sizes="90vw" priority={i === 0} fallbackAlt="" />
                  </div>
                )}
                <div className="w-full">
                  <div className={`mb-3 sm:mb-4 ${subFont} ${subWeight}`}>
                    <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', textAlign: subAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                  <div className={`${descFont} ${descWeight}`}>
                    <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.9)', textAlign: descAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                </div>
              </div>
            );

            const desktop = (
              <div className="w-full hidden lg:flex lg:flex-row items-end justify-start gap-16">
                <div className="lg:min-w-[350px] lg:max-w-[500px]">
                  <div className={`mb-6 ${subFont} ${subWeight}`}>
                    <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', textAlign: subAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                  <div className={`${descFont} ${descWeight}`}>
                    <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.9)', textAlign: descAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                </div>
                {item.image?.url && (
                  <div className="relative flex-shrink-0 flex items-center justify-center" style={{ height: '60vh', maxHeight: '60vh' }}>
                    <PrismicNextImage field={item.image} width={800} height={600} className="h-full w-auto object-contain" sizes="500px" priority={i === 0} fallbackAlt="" />
                  </div>
                )}
              </div>
            );

            return (
              <div key={i} className="relative w-screen h-full flex items-end justify-start px-4 sm:px-6 md:px-8 lg:px-16 pb-16 sm:pb-20 lg:pb-16 pt-16 sm:pt-20 lg:pt-0">
                {href ? <TransitionLink href={href} className="w-full transition-opacity hover:opacity-80">{mobile}{desktop}</TransitionLink> : <>{mobile}{desktop}</>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HorizontalScroll;
