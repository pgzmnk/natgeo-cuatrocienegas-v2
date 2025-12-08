'use client';

import { FC, useRef, useState, useMemo, useEffect, useLayoutEffect, useCallback } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { createSplitTextWithMask, cleanupSplitText, SplitTextInstance } from '@/utils/splitTextUtils';
import { Icon } from '@iconify/react';
import { getSequenceStrings } from '@/utils/sequenceLocalization';
import { SimpleLocale } from '@/i18n';
import RichText from '@/components/RichText';
import Image from 'next/image';
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger, SplitText);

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

interface ImageData { id: number; url: string; filename: string; bucketImagePath: string; }

const TIMING = { exit: 0.6, entry: 0.8, fadeOut: 0.8 };
const POSITIONS = { left: "text-left max-w-2xl mr-auto", center: "text-center max-w-5xl mx-auto", right: "text-right max-w-2xl ml-auto" };
const BACKGROUNDS = { transparent: "", color: "backdrop-blur-sm", glassmorphism: "bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl" };
const ALIGNS = { left: 'text-left' as const, center: 'text-center' as const, right: 'text-right' as const };

const getImageUrl = (path: string) => `/api/image?bucketPath=${encodeURIComponent(path)}`;

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#FFFFFF';
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const imgRefs = useRef<HTMLDivElement[]>([]);
  const txtRefs = useRef<HTMLDivElement[]>([]);
  const splits = useRef<SplitTextInstance[]>([]);
  const lines = useRef<HTMLElement[][]>([]);
  const frame = useRef({ current: 0, last: 0 });
  const completed = useRef(false);

  const endFadeOut = slice.primary.end_fade_out as boolean || false;
  const bucketPath = slice.primary.s3_bucket_url as string || '';
  const showIndicator = slice.primary.show_scroll_indicator ?? true;
  const bgType = slice.primary.background_type as string || 'color';
  const bgColor = slice.primary.background_color as string || '#000000';
  const bgImage = slice.primary.background_image;

  const [images, setImages] = useState<ImageData[]>([]);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showScroll, setShowScroll] = useState(true);
  const [locale] = useState<SimpleLocale>(() => typeof window === 'undefined' ? 'en' : document.documentElement.lang.startsWith('es') ? 'es' : 'en');
  const loadCount = useRef(0);
  const loadTotal = useRef(0);

  const sections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items.map(item => ({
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
    })).sort((a, b) => a.startPercentage - b.startPercentage);
  }, [slice.primary.text_items, mainColor]);

  const totalFrames = images.length;
  const snapping = sections.length > 0;
  const totalSections = snapping ? (endFadeOut ? sections.length + 1 : sections.length) : 0;
  const ready = useHydrationReady(loaded);

  useEffect(() => {
    if (!bucketPath) return;
    fetch(`/api/images?bucketPath=${encodeURIComponent(bucketPath)}`)
      .then(r => r.json())
      .then(d => d.success && d.data?.length ? setImages(d.data) : setError(d.message || 'Failed to fetch'))
      .catch(e => setError(e.message));
  }, [bucketPath]);

  useEffect(() => {
    if (!images.length) return;
    loadCount.current = 0;
    loadTotal.current = Math.min(images.length, 20);

    const onLoad = () => {
      loadCount.current++;
      setProgress(Math.round((loadCount.current / loadTotal.current) * 100));
      if (loadCount.current >= loadTotal.current) setLoaded(true);
    };

    images.slice(0, loadTotal.current).forEach(img => {
      const el = new window.Image();
      el.onload = el.onerror = onLoad;
      el.src = getImageUrl(img.bucketImagePath);
    });
  }, [images]);

  // Lock scroll immediately on mount - useLayoutEffect runs before paint
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const lenis = (window as { lenis?: { stop: () => void; start: () => void } }).lenis;
    lenis?.stop();
  }, []);

  useEffect(() => {
    if (loaded) {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      const lenis = (window as { lenis?: { stop: () => void; start: () => void } }).lenis;
      lenis?.start();
      return;
    }
    const prevent = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    const preventKeys = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'Space', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault();
    };
    window.addEventListener('wheel', prevent, { passive: false, capture: true });
    window.addEventListener('touchmove', prevent, { passive: false, capture: true });
    window.addEventListener('keydown', preventKeys, { capture: true });
    return () => {
      window.removeEventListener('wheel', prevent, { capture: true });
      window.removeEventListener('touchmove', prevent, { capture: true });
      window.removeEventListener('keydown', preventKeys, { capture: true });
    };
  }, [loaded]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => setShowScroll(window.scrollY <= 100);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const updateFrame = useCallback((f: number) => {
    const clamped = Math.round(Math.max(0, Math.min(totalFrames - 1, f)));
    frame.current.last = clamped;
    imgRefs.current.forEach((el, i) => el && gsap.set(el, { opacity: i === clamped ? 1 : 0 }));
  }, [totalFrames]);

  const navigate = useCallback((to: number, from: number, done?: () => void) => {
    const isFadeOut = to === sections.length;
    const dir = to > from ? 1 : -1;
    const tl = gsap.timeline({ onComplete: done });

    if (from >= 0 && from < txtRefs.current.length && lines.current[from]?.length) {
      tl.to(lines.current[from], { yPercent: dir > 0 ? -110 : 110, duration: TIMING.exit, ease: 'power2.in', stagger: 0.04 }, 0);
      tl.to(txtRefs.current[from], { opacity: 0, duration: 0.4 }, 0);
      tl.set(txtRefs.current[from], { visibility: 'hidden' }, TIMING.exit);
    }

    if (isFadeOut) {
      const last = sections[sections.length - 1];
      if (last) tl.to(frame.current, { current: Math.floor((last.endPercentage / 100) * (totalFrames - 1)), duration: 0.6, ease: 'power2.out', onUpdate: () => updateFrame(frame.current.current) }, 0);
      tl.to(innerRef.current, { opacity: 0, duration: TIMING.fadeOut, ease: 'power1.out' }, 0.3);
      completed.current = true;
    } else if (to >= 0 && to < txtRefs.current.length) {
      const el = txtRefs.current[to], ln = lines.current[to];
      if (el && ln?.length) {
        tl.set(el, { visibility: 'visible', zIndex: 1 }, TIMING.exit);
        tl.to(el, { opacity: 1, duration: 0.3 }, TIMING.exit);
        tl.fromTo(ln, { yPercent: 110 }, { yPercent: 0, duration: TIMING.entry, stagger: 0.08, ease: 'power2.out' }, TIMING.exit);
      }
      const s = sections[to];
      if (s) tl.to(frame.current, { current: Math.floor(((s.startPercentage + s.endPercentage) / 200) * (totalFrames - 1)), duration: 1, ease: 'power2.inOut', onUpdate: () => updateFrame(frame.current.current) }, 0);
    }
  }, [sections, totalFrames, updateFrame]);

  const jumpTo = useCallback((idx: number) => {
    txtRefs.current.forEach((el, i) => {
      if (!el) return;
      const active = i === idx;
      gsap.set(el, { opacity: active ? 1 : 0, visibility: active ? 'visible' : 'hidden', zIndex: active ? 1 : 0 });
      if (lines.current[i]?.length) gsap.set(lines.current[i], { yPercent: active ? 0 : 110 });
    });
    const s = sections[idx];
    if (s) {
      frame.current.current = Math.floor(((s.startPercentage + s.endPercentage) / 200) * (totalFrames - 1));
      updateFrame(frame.current.current);
    }
  }, [sections, totalFrames, updateFrame]);

  const { currentIndex, setCurrentIndex, setAnimating } = usePinnedScroll({
    containerRef, innerRef,
    totalItems: totalSections,
    onNavigate: (idx) => {
      setAnimating(true);
      navigate(idx, currentIndex.current, () => setAnimating(false));
      setCurrentIndex(idx);
    },
    onEnter: () => {
      setAnimating(true);
      completed.current = false;
      gsap.set(innerRef.current, { opacity: 1 });
      frame.current.current = 0;
      updateFrame(0);
      setCurrentIndex(0);
      jumpTo(0);
      setTimeout(() => setAnimating(false), 500);
    },
    onLeave: () => {},
    onEnterBack: () => {
      completed.current = false;
      gsap.set(innerRef.current, { opacity: 1 });
      const lastIdx = sections.length - 1;
      const s = sections[lastIdx];
      if (s) {
        frame.current.current = Math.floor((s.endPercentage / 100) * (totalFrames - 1));
        updateFrame(frame.current.current);
      }
      setCurrentIndex(lastIdx);
      jumpTo(lastIdx);
    },
    onLeaveBack: () => {
      frame.current.current = 0;
      updateFrame(0);
      gsap.set(innerRef.current, { opacity: 1 });
    },
    enabled: ready && snapping && totalSections > 0,
  });

  useGSAP(() => {
    if (!ready || !snapping) return;

    const els = Array.from(innerRef.current?.querySelectorAll<HTMLDivElement>('.text-section-item') || []);
    txtRefs.current = els;
    splits.current = [];
    lines.current = [];

    els.forEach((el, i) => {
      gsap.set(el, { autoAlpha: 0, visibility: 'hidden', zIndex: 0 });
      el.querySelectorAll('.split-line-mask').forEach(m => m.remove());

      const allLines: HTMLElement[] = [];
      el.querySelectorAll('h1, h2, h3, h4, h5, h6, p').forEach(txt => {
        const split = createSplitTextWithMask(txt as HTMLElement);
        splits.current.push(split);
        allLines.push(...split.lines);
      });

      lines.current[i] = allLines;
      gsap.set(allLines, { yPercent: 110 });
    });

    const initFrame = completed.current ? frame.current.last : 0;
    imgRefs.current.forEach((el, i) => el && gsap.set(el, { opacity: i === initFrame ? 1 : 0 }));
    ScrollTrigger.refresh();

    return () => cleanupSplitText(containerRef.current!, splits.current);
  }, { scope: containerRef, dependencies: [ready, snapping] });

  useGSAP(() => {
    if (!ready || snapping) return;
    const st = ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.3,
      pin: innerRef.current,
      pinSpacing: false,
      onUpdate: self => updateFrame(self.progress * (totalFrames - 1)),
    });
    return () => st.kill();
  }, { scope: containerRef, dependencies: [ready, snapping, totalFrames] });

  const loading = !loaded && !error;

  return (
    <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="relative w-full" style={{ height: '200vh', backgroundColor: bgColor, isolation: 'isolate' }}>
      <div ref={innerRef} className="w-full overflow-hidden z-0" style={{ backgroundColor: bgColor, height: '100dvh' }}>
        {bgType === 'image' && bgImage && 'url' in bgImage && bgImage.url && (
          <div className="absolute inset-0 w-full h-full z-0">
            <Image src={bgImage.url} alt="" fill className="object-cover" priority quality={90} />
          </div>
        )}

        <div className="absolute inset-0 w-full h-full z-10">
          {images.map((img, i) => (
            <div key={img.id} ref={el => { if (el) imgRefs.current[i] = el; }} className="sequence-image absolute inset-0 w-full h-full opacity-0">
              <Image src={getImageUrl(img.bucketImagePath)} alt={img.filename} fill className="object-cover" priority={i === 0} quality={90} sizes="100vw" />
            </div>
          ))}
        </div>

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-50 p-8" style={{ backgroundColor: bgColor }}>
            <h2 className="text-red-500 text-xl font-bold mb-4">Error Loading Sequence</h2>
            <p className="text-white mb-4">{error}</p>
          </div>
        )}

        {loading && (
          <div className="fixed inset-0 flex flex-col items-center justify-center z-[100]" style={{ backgroundColor: bgColor }}>
            <div className="w-48 sm:w-64 md:w-80">
              <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
                <div className="h-full bg-white rounded-full transition-all duration-300 ease-out" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-white/70 text-sm font-inter mt-4 text-center">{progress < 100 ? `${progress}%` : 'Initializing...'}</p>
            </div>
          </div>
        )}

        {sections.length > 0 && (
          <div className={`absolute inset-0 z-20 p-8 pointer-events-none ${!ready ? 'opacity-0 invisible' : ''}`}>
            {sections.map((s, i) => (
              <div key={i} className={`absolute inset-x-0 flex justify-${s.horizontalPosition} pointer-events-none px-6 md:px-10 lg:px-16 overflow-hidden`} style={{ top: `${s.yPosition}%`, transform: 'translateY(-50%)' }}>
                <div className={`text-section-item w-full px-8 py-6 rounded-2xl opacity-0 invisible ${POSITIONS[s.horizontalPosition]} ${BACKGROUNDS[s.backgroundType]}`} data-section-index={i} style={{ color: s.textColor || '#FFFFFF', backgroundColor: s.backgroundType === 'color' && s.backgroundColor ? `${s.backgroundColor}B3` : undefined, overflow: 'hidden' }}>
                  {isFilled.richText(s.subtitle) && <RichText field={s.subtitle} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre' }} />}
                  {isFilled.richText(s.title) && <RichText field={s.title} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-bamba-bold', bodyFont: 'font-bamba-bold' }} />}
                  {isFilled.richText(s.description) && <RichText field={s.description} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', maxWidth: '100%' }} />}
                </div>
              </div>
            ))}
          </div>
        )}

        {showIndicator && showScroll && loaded && !error && (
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
