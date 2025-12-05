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

if (typeof window !== 'undefined') {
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

const FONT_MAP = { switzer: 'font-switzer', bamba: 'font-bamba-bold', averia: 'font-averia-serif-libre', inter: 'font-inter' } as const;
const WEIGHT_MAP = { normal: 'font-normal', bold: 'font-bold', light: 'font-light', medium: 'font-medium' } as const;
const ALIGNMENT_MAP = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

const ANIMATION = { SLIDE: 0.55, FADE: 0.5, SECTION_FADE: 0.8 };

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const slidesContainerRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const mobileIndicatorRef = useRef<HTMLDivElement>(null);
  const desktopIndicatorRef = useRef<HTMLDivElement>(null);
  const lineContainerRef = useRef<HTMLDivElement>(null);

  const timeline = slice.primary.timeline as TimelineItem[] | undefined;
  const slidesCount = timeline?.length || 0;
  const totalSections = slidesCount + 1; // +1 for fade-out
  const isReady = useHydrationReady(slidesCount > 0);

  const updateIndicators = useCallback((index: number) => {
    const clampedIndex = Math.max(0, Math.min(slidesCount - 1, index));
    if (lineRef.current) {
      gsap.to(lineRef.current, { scaleX: clampedIndex / Math.max(1, slidesCount - 1), duration: 0.3, ease: 'power2.out' });
    }
    document.querySelectorAll('[data-year-item]').forEach((item, i) => {
      const isActive = i === clampedIndex;
      const distance = Math.abs(clampedIndex - i);
      gsap.to(item, { opacity: isActive ? 1 : distance <= 1 ? 0.7 : 0.4, scale: isActive ? 1 : 0.75, duration: 0.25, ease: 'power2.out' });
    });
  }, [slidesCount]);

  const animateToSlide = useCallback((targetIndex: number, onComplete?: () => void) => {
    const slidesContainer = slidesContainerRef.current;
    const inner = innerRef.current;
    if (!slidesContainer || !inner) return;

    const isFadeOut = targetIndex >= slidesCount;

    if (isFadeOut) {
      gsap.to([slidesContainer, lineContainerRef.current, mobileIndicatorRef.current, desktopIndicatorRef.current].filter(Boolean), {
        opacity: 0, duration: ANIMATION.FADE, ease: 'power2.in'
      });
      gsap.to(inner, { opacity: 0, duration: ANIMATION.SECTION_FADE, delay: 0.2, ease: 'power2.in', onComplete });
    } else {
      gsap.to(slidesContainer, {
        x: -targetIndex * window.innerWidth,
        duration: ANIMATION.SLIDE,
        ease: 'cubic-bezier(.74,.35,0,.97)',
        onComplete
      });
      updateIndicators(targetIndex);
    }
  }, [slidesCount, updateIndicators]);

  const showContent = useCallback((index: number) => {
    const slidesContainer = slidesContainerRef.current;
    const inner = innerRef.current;
    if (!slidesContainer || !inner) return;

    gsap.set(inner, { opacity: 1 });
    gsap.set(slidesContainer, { opacity: 1, x: -index * window.innerWidth });
    gsap.to([lineContainerRef.current, mobileIndicatorRef.current, desktopIndicatorRef.current].filter(Boolean), {
      opacity: 1, duration: ANIMATION.FADE, delay: 0.05, ease: 'power2.out'
    });
    updateIndicators(index);
  }, [updateIndicators]);

  const { currentIndex, setCurrentIndex, setAnimating } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems: totalSections,
    onNavigate: (idx) => {
      setAnimating(true);
      animateToSlide(idx, () => setAnimating(false));
      setCurrentIndex(idx);
    },
    onEnter: () => { setCurrentIndex(0); showContent(0); },
    onLeave: () => gsap.set(innerRef.current, { opacity: 0 }),
    onEnterBack: () => { setCurrentIndex(slidesCount - 1); showContent(slidesCount - 1); },
    onLeaveBack: () => gsap.set(innerRef.current, { opacity: 1 }),
    enabled: isReady && slidesCount > 0,
  });

  const handleYearClick = useCallback((index: number) => {
    if (currentIndex.current === index) return;
    setAnimating(true);
    animateToSlide(index, () => setAnimating(false));
    setCurrentIndex(index);
  }, [animateToSlide, setAnimating, setCurrentIndex, currentIndex]);

  useGSAP(() => {
    if (!isReady || !slidesCount) return;
    gsap.set(innerRef.current, { opacity: 0 });
    gsap.set(slidesContainerRef.current, { x: 0, opacity: 1 });
    gsap.set(lineRef.current, { scaleX: 0 });
    gsap.set([lineContainerRef.current, mobileIndicatorRef.current, desktopIndicatorRef.current].filter(Boolean), { opacity: 0 });
    ScrollTrigger.refresh();
  }, { scope: containerRef, dependencies: [isReady, slidesCount] });

  if (!timeline?.length) return null;

  return (
    <section ref={containerRef} className="relative w-full bg-black" data-slice-type={slice.slice_type} style={{ height: '200vh', isolation: 'isolate' }}>
      <div ref={innerRef} className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
        {/* Mobile year indicators */}
        <div ref={mobileIndicatorRef} className="fixed top-16 sm:top-20 md:top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none lg:hidden flex flex-row items-center justify-center gap-2 sm:gap-3 md:gap-4 opacity-0 px-2">
          {timeline.map((item, index) => (
            <div key={index} data-year-item className="relative flex items-center justify-center origin-center flex-shrink-0">
              <span className="block font-bold text-white tracking-wide whitespace-nowrap text-center text-[11px] sm:text-xs md:text-sm shadow-text tabular-nums">{item.year}</span>
            </div>
          ))}
        </div>

        {/* Desktop year indicators */}
        <div ref={desktopIndicatorRef} className="hidden lg:block fixed left-6 xl:left-10 2xl:left-12 top-24 xl:top-26 z-30 select-none opacity-0">
          <div className="flex flex-col gap-2 lg:gap-3">
            {timeline.map((item, index) => (
              <div key={index} data-year-item onClick={() => handleYearClick(index)} className="relative origin-left cursor-pointer pointer-events-auto transition-opacity hover:opacity-70">
                <span className="block font-bold text-white tracking-wider whitespace-nowrap text-base lg:text-lg xl:text-xl shadow-text tabular-nums">{item.year}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Progress line */}
        <div ref={lineContainerRef} className="absolute top-1/2 left-0 w-full h-px transform -translate-y-1/2 z-0 hidden sm:block pointer-events-none opacity-0">
          <div className="absolute inset-0 bg-white/30" />
          <div ref={lineRef} className="relative h-full bg-white origin-left scale-x-0" />
        </div>

        {/* Slides */}
        <div ref={slidesContainerRef} className="flex h-full relative z-10" style={{ width: `${slidesCount * 100}vw` }}>
          {timeline.map((item, index) => {
            const subtitleAlign = ALIGNMENT_MAP[item.year_subtitle_alignment as keyof typeof ALIGNMENT_MAP] || 'text-center';
            const subtitleFont = FONT_MAP[item.year_subtitle_font_family as keyof typeof FONT_MAP] || 'font-switzer';
            const subtitleWeight = WEIGHT_MAP[item.year_subtitle_font_weight as keyof typeof WEIGHT_MAP] || 'font-medium';
            const descAlign = ALIGNMENT_MAP[item.description_alignment as keyof typeof ALIGNMENT_MAP] || 'text-center';
            const descFont = FONT_MAP[item.description_font_family as keyof typeof FONT_MAP] || 'font-inter';
            const descWeight = WEIGHT_MAP[item.description_font_weight as keyof typeof WEIGHT_MAP] || 'font-normal';

            let linkUrl: string | null = null;
            if (isFilled.link(item.article_link) && item.article_link) {
              if ('uid' in item.article_link && item.article_link.uid && 'lang' in item.article_link) {
                const locale = (item.article_link.lang as string).split('-')[0] as SimpleLocale;
                linkUrl = `/${locale}/${getLocalizedSection('articles', locale)}/${item.article_link.uid}`;
              } else if ('url' in item.article_link) {
                linkUrl = item.article_link.url as string;
              }
            }

            const content = (
              <div className="w-full flex flex-col lg:flex-row items-end justify-start gap-8 lg:gap-16">
                <div className="w-full lg:w-auto lg:min-w-[350px] lg:max-w-[500px] order-2 lg:order-1">
                  <div className={`mb-6 ${subtitleFont} ${subtitleWeight}`}>
                    <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', textAlign: subtitleAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                  <div className={`${descFont} ${descWeight}`}>
                    <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.9)', textAlign: descAlign, animated: false, maxWidth: '100%' }} />
                  </div>
                </div>
                {item.image?.url && (
                  <div className="relative flex-shrink-0 flex items-center justify-center order-1 lg:order-2" style={{ height: '60vh', maxHeight: '60vh' }}>
                    <PrismicNextImage field={item.image} width={800} height={600} className="h-full w-auto object-contain" sizes="(max-width: 640px) 80vw, (max-width: 1024px) 45vw, 500px" priority={index === 0} fallbackAlt="" />
                  </div>
                )}
              </div>
            );

            return (
              <div key={index} className="relative w-screen h-full flex items-end justify-start px-4 sm:px-6 md:px-8 lg:px-16 pb-12 lg:pb-16">
                {linkUrl ? <TransitionLink href={linkUrl} className="w-full transition-opacity hover:opacity-80">{content}</TransitionLink> : content}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HorizontalScroll;
