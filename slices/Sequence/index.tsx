'use client';

import { FC, useRef, useState, useMemo, useEffect, useLayoutEffect, useCallback, useId } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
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

// EASING CONFIG: Change these values to modify animation curves
// Options: 'none' (linear), 'power1', 'power2', 'power3', 'power4', 'expo', 'circ'
const EASE = { in: 'power2.in', out: 'power3.out', fade: 'power2.out', inOut: 'power2.inOut' };
const TIMING = { exit: 0.5, entry: 0.7, fade: 0.4, stagger: 0.05 };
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
  const frame = useRef({ current: 0 });
  const activeTl = useRef<gsap.core.Timeline | null>(null);
  const instanceId = useId();
  const splits = useRef<{ lines: HTMLElement[]; revert: () => void }[]>([]);
  const lines = useRef<HTMLElement[][]>([]);
  const bucketPath = slice.primary.s3_bucket_url as string || '';
  const showIndicator = slice.primary.show_scroll_indicator ?? true;
  const bgType = slice.primary.background_type as string || 'color';
  const bgColor = slice.primary.background_color as string || '#000000';
  const bgImage = slice.primary.background_image;

  const [images, setImages] = useState<ImageData[]>([]);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locale] = useState<SimpleLocale>(() => typeof window === 'undefined' ? 'en' : document.documentElement.lang.startsWith('es') ? 'es' : 'en');
  const indicatorRef = useRef<HTMLDivElement>(null);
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
      window.dispatchEvent(new CustomEvent('loader:complete'));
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

  const killActiveTl = useCallback(() => {
    if (activeTl.current) {
      activeTl.current.kill();
      activeTl.current = null;
    }
  }, []);

  const updateFrame = useCallback((f: number) => {
    const clamped = Math.round(Math.max(0, Math.min(totalFrames - 1, f)));
    imgRefs.current.forEach((el, i) => el && gsap.set(el, { opacity: i === clamped ? 1 : 0 }));
  }, [totalFrames]);

  const sectionFrame = useCallback((s: TextSection) =>
    Math.floor(((s.startPercentage + s.endPercentage) / 200) * (totalFrames - 1))
  , [totalFrames]);

  const resetTexts = useCallback((keep: number[] = [], yDir = '100%') => {
    txtRefs.current.forEach((el, i) => {
      if (!el) return;
      gsap.killTweensOf(el);
      if (lines.current[i]?.length) gsap.killTweensOf(lines.current[i]);
      if (!keep.includes(i)) {
        gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
        if (lines.current[i]?.length) gsap.set(lines.current[i], { y: yDir });
      }
    });
  }, []);

  const navigate = useCallback((to: number, from: number) => {
    killActiveTl();
    resetTexts([from, to]);
    gsap.killTweensOf(frame.current);

    const dir = to > from ? 1 : -1;
    activeTl.current = gsap.timeline();

    if (from >= 0 && from < txtRefs.current.length && txtRefs.current[from]) {
      const fromLn = lines.current[from];
      if (fromLn?.length) {
        activeTl.current.to(fromLn, {
          y: dir > 0 ? '-100%' : '100%',
          duration: TIMING.exit, stagger: TIMING.stagger, ease: EASE.in,
        }, 0);
      }
      activeTl.current.to(txtRefs.current[from], { opacity: 0, duration: TIMING.fade }, 0);
      activeTl.current.set(txtRefs.current[from], { visibility: 'hidden', zIndex: 0 }, TIMING.exit);
    }

    if (to >= 0 && to < txtRefs.current.length && txtRefs.current[to]) {
      const el = txtRefs.current[to];
      const toLn = lines.current[to];
      activeTl.current.set(el, { visibility: 'visible', zIndex: 1 }, TIMING.exit * 0.5);
      activeTl.current.to(el, { opacity: 1, duration: TIMING.fade, ease: EASE.fade }, TIMING.exit * 0.5);
      if (toLn?.length) {
        activeTl.current.fromTo(toLn,
          { y: '100%' },
          { y: '0%', duration: TIMING.entry, stagger: TIMING.stagger, ease: EASE.out },
          TIMING.exit * 0.5
        );
      }

      const s = sections[to];
      if (s) {
        activeTl.current.to(frame.current, {
          current: sectionFrame(s), duration: 1, ease: EASE.inOut,
          onUpdate: () => updateFrame(frame.current.current)
        }, 0);
      }
    }
  }, [sections, sectionFrame, updateFrame, killActiveTl, resetTexts]);

  const fadeIn = useCallback((from: 'top' | 'bottom') => {
    killActiveTl();

    const idx = from === 'top' ? 0 : sections.length - 1;
    if (indicatorRef.current) gsap.set(indicatorRef.current, { autoAlpha: idx === 0 ? 1 : 0 });
    const s = sections[idx];

    resetTexts([], from === 'top' ? '100%' : '-100%');

    if (s) {
      gsap.killTweensOf(frame.current);
      frame.current.current = sectionFrame(s);
      updateFrame(frame.current.current);
    }

    const el = txtRefs.current[idx];
    const ln = lines.current[idx];
    activeTl.current = gsap.timeline();
    if (el) {
      gsap.set(el, { visibility: 'visible', zIndex: 1, opacity: 0 });
      if (ln?.length) gsap.set(ln, { y: '100%' });
      activeTl.current.to(el, { opacity: 1, duration: TIMING.fade, ease: EASE.fade }, 0);
      if (ln?.length) {
        activeTl.current.to(ln, { y: '0%', duration: TIMING.entry, stagger: TIMING.stagger, ease: EASE.out }, 0.05);
      }
    }
  }, [sections, sectionFrame, updateFrame, killActiveTl, resetTexts]);

  const fadeOut = useCallback((direction: 'forward' | 'backward', currentIdx: number, done: () => void) => {
    killActiveTl();

    if (direction === 'backward' && currentIdx <= 0) { done(); return; }

    const el = txtRefs.current[currentIdx];
    const ln = lines.current[currentIdx];
    const fwd = direction === 'forward';

    activeTl.current = gsap.timeline({ onComplete: done });
    if (el) {
      if (ln?.length) {
        activeTl.current.to(ln, {
          y: fwd ? '-100%' : '100%',
          duration: TIMING.exit, stagger: TIMING.stagger, ease: EASE.in,
        }, 0);
      }
      activeTl.current.to(el, { opacity: 0, duration: TIMING.fade }, 0);
    }
  }, [killActiveTl]);

  const { currentIndex, setCurrentIndex } = usePinnedScroll({
    containerRef, innerRef,
    totalItems: sections.length,
    onNavigate: (idx) => {
      if (indicatorRef.current) gsap.set(indicatorRef.current, { autoAlpha: idx === 0 ? 1 : 0 });
      navigate(idx, currentIndex.current);
      setCurrentIndex(idx);
    },
    onFadeIn: fadeIn,
    onFadeOut: fadeOut,
    enabled: ready && snapping && sections.length > 0,
  });

  useEffect(() => {
    if (!ready || !snapping || !containerRef.current || !innerRef.current) return;

    const gsapCtx = gsap.context(() => {
      const els = Array.from(innerRef.current!.querySelectorAll<HTMLDivElement>('.text-section-item'));
      txtRefs.current = els;
      splits.current = [];
      lines.current = [];

      els.forEach((el, i) => {
        const allLines: HTMLElement[] = [];
        el.querySelectorAll('h1, h2, h3, h4, h5, h6, p').forEach(txt => {
          const split = new SplitText(txt, {
            type: 'lines',
            mask: 'lines',
            linesClass: `seq-line-${instanceId.replace(/:/g, '')}-++`
          }) as unknown as { lines: HTMLElement[]; revert: () => void };
          splits.current.push(split);
          allLines.push(...split.lines);
        });
        lines.current[i] = allLines;
        gsap.set(allLines, { y: '100%' });
        gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
      });

      imgRefs.current.forEach((el, j) => el && gsap.set(el, { opacity: j === 0 ? 1 : 0 }));

      // Show first item — fadeIn fires before this effect, so we must reveal it here
      const firstEl = els[0];
      if (firstEl) {
        gsap.set(firstEl, { opacity: 1, visibility: 'visible', zIndex: 1 });
        if (lines.current[0]?.length) gsap.set(lines.current[0], { y: '0%' });
      }

      ScrollTrigger.refresh();
    }, containerRef);

    return () => {
      killActiveTl();
      splits.current.forEach(s => s?.revert?.());
      splits.current = [];
      lines.current = [];
      gsapCtx.revert();
    };
  }, [ready, snapping, killActiveTl, instanceId]);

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
                  {isFilled.richText(s.subtitle) && <RichText field={s.subtitle} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', sizeMode: 'display' }} />}
                  {isFilled.richText(s.title) && <RichText field={s.title} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-bamba-bold', bodyFont: 'font-bamba-bold', sizeMode: 'display' }} />}
                  {isFilled.richText(s.description) && <RichText field={s.description} config={{ textColor: s.textColor, textAlign: ALIGNS[s.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', maxWidth: '100%', sizeMode: 'display' }} />}
                </div>
              </div>
            ))}
          </div>
        )}

        {showIndicator && loaded && !error && sections.length > 0 && (
          <div ref={indicatorRef} className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="flex flex-col items-center gap-2">
              <Icon icon="material-symbols:swipe-up-rounded" className="text-white animate-bounce md:hidden" width="32" height="32" />
              <Icon icon="guidance:down-arrow" className="text-white animate-bounce hidden md:block" width="32" height="32" />
              <span className="text-white text-sm font-averia-serif-libre tracking-wide md:hidden">{getSequenceStrings(locale).swipe}</span>
              <span className="text-white text-sm font-averia-serif-libre tracking-wide hidden md:block">{getSequenceStrings(locale).scroll}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Sequence;
