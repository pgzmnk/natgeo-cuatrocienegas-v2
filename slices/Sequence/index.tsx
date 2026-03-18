'use client';

import { FC, useRef, useState, useMemo, useEffect, useCallback, useId } from 'react';
import { Content, RichTextField, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Icon } from '@iconify/react';
import { getSequenceStrings } from '@/utils/sequenceLocalization';
import { SimpleLocale } from '@/i18n';
import RichText from '@/components/RichText';
import Image from 'next/image';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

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

/** Per-section band on 0–100 timeline: fade-in, long hold, slower fade-out, gap */
const BAND_FADE_IN_FRAC = 0.12;
const BAND_FADE_OUT_START_FRAC = 0.72;
const BAND_FADE_OUT_FRAC = 0.2;
const TEXT_SCRUB_SEC = 1.05;
const SNAP_DEBOUNCE_MS = 160;
const SNAP_MIN_DELTA = 0.018;
const SNAP_SCROLL_DURATION = 0.85;

function textBandLayout(sectionCount: number) {
  const W = 100 / sectionCount;
  return Array.from({ length: sectionCount }, (_, i) => {
    const bandStart = i * W;
    const fadeInEnd = bandStart + W * BAND_FADE_IN_FRAC;
    const fadeOutStart = bandStart + W * BAND_FADE_OUT_START_FRAC;
    const fadeOutEnd = Math.min(bandStart + W * 0.98, fadeOutStart + W * BAND_FADE_OUT_FRAC);
    const snap01 = (bandStart + W * 0.42) / 100;
    return { bandStart, fadeInEnd, fadeOutStart, fadeOutEnd, fadeInDur: W * BAND_FADE_IN_FRAC, fadeOutDur: fadeOutEnd - fadeOutStart, snap01, W };
  });
}

function nearestSnap01(value: number, points: number[]): number {
  if (points.length === 0) return value;
  return points.reduce((best, p) => (Math.abs(p - value) < Math.abs(best - value) ? p : best));
}

function sectionIndexFromScrollProgress(progress01: number, sectionCount: number): number {
  if (sectionCount <= 0) return 0;
  const x = progress01 * 100;
  const W = 100 / sectionCount;
  return Math.min(sectionCount - 1, Math.max(0, Math.floor(x / W)));
}

const POSITIONS = {
  left: 'text-left max-w-2xl mr-auto',
  center: 'text-center max-w-5xl mx-auto',
  right: 'text-right max-w-2xl ml-auto',
};
const BACKGROUNDS = {
  transparent: '',
  color: 'backdrop-blur-sm',
  glassmorphism: 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl',
};
const ALIGNS = { left: 'text-left' as const, center: 'text-center' as const, right: 'text-right' as const };
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;

const getImageUrl = (path: string) => `/api/image?bucketPath=${encodeURIComponent(path)}`;

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const [isLightweight] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'lightweight',
  );
  const pinnedId = useId();
  const mainColor = (context as { mainColor?: string })?.mainColor || '#FFFFFF';
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const imgRefs = useRef<HTMLDivElement[]>([]);
  const txtRefs = useRef<HTMLDivElement[]>([]);
  const indicatorShownRef = useRef(true);
  const bucketPath = (slice.primary.s3_bucket_url as string) || '';
  const showIndicator = slice.primary.show_scroll_indicator ?? true;
  const bgType = (slice.primary.background_type as string) || 'color';
  const bgColor = (slice.primary.background_color as string) || '#000000';
  const bgImage = slice.primary.background_image;

  const [images, setImages] = useState<ImageData[]>([]);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locale] = useState<SimpleLocale>(() =>
    typeof window === 'undefined' ? 'en' : document.documentElement.lang.startsWith('es') ? 'es' : 'en',
  );
  const [indicatorVisible, setIndicatorVisible] = useState(true);
  const loadCount = useRef(0);
  const loadTotal = useRef(0);

  const sections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items
      .map((item) => ({
        startPercentage: item.start_percentage ?? 0,
        endPercentage: item.end_percentage ?? 100,
        subtitle: item.subtitle || [],
        title: item.title || [],
        description: item.description || [],
        horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') || 'center',
        yPosition: 50 - ((item.y_position || 0) / 2),
        textColor: item.text_color || mainColor,
        textSize: (item.text_size as 'small' | 'medium' | 'large') || 'medium',
        backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') || 'transparent',
        backgroundColor: item.background_color || '#000000',
      }))
      .sort((a, b) => a.startPercentage - b.startPercentage);
  }, [slice.primary.text_items, mainColor]);

  const totalFrames = images.length;
  const hasText = sections.length > 0;
  const ready = useHydrationReady(loaded);

  const sectionVh = hasText ? Math.max(2, sections.length + 1) * 100 : 200;

  useEffect(() => {
    if (!bucketPath) return;
    fetch(`/api/images?bucketPath=${encodeURIComponent(bucketPath)}`)
      .then((r) => r.json())
      .then((d) => (d.success && d.data?.length ? setImages(d.data) : setError(d.message || 'Failed to fetch')))
      .catch((e) => setError(e.message));
  }, [bucketPath]);

  useEffect(() => {
    if (!images.length) return;
    loadCount.current = 0;
    loadTotal.current = isLightweight ? 1 : Math.min(images.length, 20);

    const onLoad = () => {
      loadCount.current++;
      setProgress(Math.round((loadCount.current / loadTotal.current) * 100));
      if (loadCount.current >= loadTotal.current) setLoaded(true);
    };

    images.slice(0, loadTotal.current).forEach((img) => {
      const el = new window.Image();
      el.onload = el.onerror = onLoad;
      el.src = getImageUrl(img.bucketImagePath);
    });
  }, [images, isLightweight]);

  useEffect(() => {
    if (loaded) {
      const lenis = (window as { lenis?: { start: () => void } }).lenis;
      lenis?.start();
      window.dispatchEvent(new CustomEvent('loader:complete'));
      return;
    }
    const prevent = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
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

  const updateFrame = useCallback(
    (f: number) => {
      if (isLightweight || totalFrames <= 0) return;
      const clamped = Math.round(Math.max(0, Math.min(totalFrames - 1, f)));
      imgRefs.current.forEach((el, i) => el && gsap.set(el, { opacity: i === clamped ? 1 : 0 }));
    },
    [totalFrames, isLightweight],
  );

  const emitPinnedProgress = useCallback(
    (st: ScrollTrigger, progress01: number, isActive: boolean, sectionCount: number) => {
      if (typeof window === 'undefined') return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.dispatchEvent(
        new CustomEvent('pinnedscroll:progress', {
          detail: {
            id: pinnedId,
            currentIndex:
              sectionCount > 0 ? sectionIndexFromScrollProgress(progress01, sectionCount) : 0,
            totalItems: Math.max(1, sectionCount),
            sectionStart: maxScroll > 0 ? st.start / maxScroll : 0,
            sectionEnd: maxScroll > 0 ? st.end / maxScroll : 1,
            isActive,
          },
        }),
      );
    },
    [pinnedId],
  );

  useGSAP(
    () => {
      if (!ready || !loaded || error || totalFrames <= 0) return;
      const container = containerRef.current;
      const inner = innerRef.current;
      if (!container || !inner) return;

      const n = sections.length;
      const emit = (st: ScrollTrigger, p: number, active: boolean) =>
        emitPinnedProgress(st, p, active, n);

      imgRefs.current.forEach((el, i) => el && gsap.set(el, { opacity: i === 0 ? 1 : 0 }));

      if (!hasText || n === 0) {
        const stOnly = ScrollTrigger.create({
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          pin: inner,
          pinSpacing: false,
          invalidateOnRefresh: true,
          onEnter: (self) => emitPinnedProgress(self, self.progress, true, 0),
          onEnterBack: (self) => emitPinnedProgress(self, self.progress, true, 0),
          onLeave: (self) => {
            emitPinnedProgress(self, self.progress, false, 0);
            window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id: pinnedId } }));
          },
          onLeaveBack: (self) => {
            emitPinnedProgress(self, self.progress, false, 0);
            window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id: pinnedId } }));
          },
          onUpdate: (self) => {
            updateFrame(self.progress * Math.max(0, totalFrames - 1));
            emitPinnedProgress(self, self.progress, self.isActive, 0);
          },
        });
        ScrollTrigger.refresh();
        return () => stOnly.kill();
      }

      const els = Array.from(inner.querySelectorAll<HTMLDivElement>('.text-section-item'));
      txtRefs.current = els;
      const layout = textBandLayout(n);
      const firstFadeOutEnd = layout[0].fadeOutEnd;

      els.forEach((el, i) => {
        gsap.set(el, {
          autoAlpha: i === 0 ? 1 : 0,
          y: i === 0 ? 0 : 32,
          zIndex: 10 + i,
        });
      });

      type LenisInstance = {
        scrollTo: (
          n: number,
          o?: { duration?: number; easing?: (t: number) => number; onComplete?: (lenis: unknown) => void },
        ) => void;
        on: (e: 'scroll', fn: () => void) => () => void;
      };
      const lenis = (window as { lenis?: LenisInstance }).lenis;
      const snapPoints = layout.map((l) => l.snap01);

      let snapTimer: ReturnType<typeof setTimeout> | undefined;
      let isSnapping = false;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          pin: inner,
          pinSpacing: false,
          scrub: TEXT_SCRUB_SEC,
          invalidateOnRefresh: true,
          onEnter: (self) => emit(self, self.progress, true),
          onEnterBack: (self) => emit(self, self.progress, true),
          onLeave: (self) => {
            emit(self, self.progress, false);
            window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id: pinnedId } }));
          },
          onLeaveBack: (self) => {
            emit(self, self.progress, false);
            window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id: pinnedId } }));
          },
          onUpdate: (self) => {
            updateFrame(self.progress * Math.max(0, totalFrames - 1));
            emit(self, self.progress, self.isActive);
            const pct = self.progress * 100;
            const show = pct < firstFadeOutEnd + 0.5;
            if (show !== indicatorShownRef.current) {
              indicatorShownRef.current = show;
              setIndicatorVisible(show);
            }
          },
        },
      });

      layout.forEach((L, i) => {
        const el = txtRefs.current[i];
        if (!el) return;
        if (i === 0) {
          tl.to(
            el,
            { autoAlpha: 0, y: -36, duration: L.fadeOutDur, ease: 'power3.in' },
            L.fadeOutStart,
          );
        } else {
          tl.set(el, { autoAlpha: 0, y: 32 }, 0);
          tl.fromTo(
            el,
            { autoAlpha: 0, y: 32 },
            { autoAlpha: 1, y: 0, duration: L.fadeInDur, ease: 'power3.out' },
            L.bandStart,
          );
          tl.to(
            el,
            { autoAlpha: 0, y: -36, duration: L.fadeOutDur, ease: 'power3.in' },
            L.fadeOutStart,
          );
        }
      });

      tl.to({}, { duration: 0.001 }, 100);

      const trySnap = () => {
        if (!lenis || isSnapping) return;
        const st = tl.scrollTrigger ?? null;
        if (!st?.isActive) return;
        const p = st.progress;
        if (p < 0.03 || p > 0.97) return;
        const target = nearestSnap01(p, snapPoints);
        if (Math.abs(target - p) < SNAP_MIN_DELTA) return;
        const y = st.start + target * (st.end - st.start);
        isSnapping = true;
        lenis.scrollTo(y, {
          duration: SNAP_SCROLL_DURATION,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          onComplete: () => {
            isSnapping = false;
          },
        });
      };

      const onLenisScroll = () => {
        if (isSnapping) return;
        if (snapTimer) clearTimeout(snapTimer);
        snapTimer = setTimeout(trySnap, SNAP_DEBOUNCE_MS);
      };

      const unsubLenis = lenis?.on('scroll', onLenisScroll);

      ScrollTrigger.refresh();

      return () => {
        if (snapTimer) clearTimeout(snapTimer);
        unsubLenis?.();
        tl.kill();
        txtRefs.current = [];
      };
    },
    {
      scope: containerRef,
      dependencies: [
        ready,
        loaded,
        error,
        totalFrames,
        hasText,
        sections,
        updateFrame,
        emitPinnedProgress,
        pinnedId,
        isLightweight,
      ],
    },
  );

  const loading = !loaded && !error && !isLightweight;

  const skipToLightweight = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'lightweight');
    window.location.href = url.toString();
  };

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
      className="relative w-full"
      style={{ minHeight: `${sectionVh}vh`, backgroundColor: bgColor, isolation: 'isolate' }}
    >
      <div ref={innerRef} className="w-full overflow-hidden z-0" style={{ backgroundColor: bgColor, height: '100dvh' }}>
        {bgType === 'image' && bgImage && 'url' in bgImage && bgImage.url && (
          <div className="absolute inset-0 w-full h-full z-0">
            <Image src={bgImage.url} alt="" fill className="object-cover" priority quality={90} />
          </div>
        )}

        <div className="absolute inset-0 w-full h-full z-10">
          {(isLightweight ? images.slice(0, 1) : images).map((img, i) => (
            <div
              key={img.id}
              ref={(el) => {
                if (el) imgRefs.current[i] = el;
              }}
              className="sequence-image absolute inset-0 w-full h-full opacity-0"
            >
              <Image
                src={getImageUrl(img.bucketImagePath)}
                alt={img.filename}
                fill
                className="object-cover"
                priority={i === 0}
                quality={90}
                sizes="100vw"
              />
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
              <p className="text-white/70 text-sm font-inter mt-4 text-center">
                {progress < 100 ? `${progress}%` : 'Initializing...'}
              </p>
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={skipToLightweight}
                  className="cursor-pointer text-white/50 hover:text-white/90 text-xs font-inter tracking-widest uppercase transition-colors duration-200 border border-white/20 hover:border-white/50 rounded-full px-5 py-2"
                >
                  Slow connection? - skip animation.
                </button>
              </div>
            </div>
          </div>
        )}

        {sections.length > 0 && (
          <div className={`absolute inset-0 z-20 p-8 pointer-events-none ${!ready ? 'opacity-0 invisible' : ''}`}>
            {sections.map((s, i) => (
              <div
                key={i}
                className={`absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]} pointer-events-none px-6 md:px-10 lg:px-16 overflow-hidden`}
                style={{ top: `${s.yPosition}%`, transform: 'translateY(-50%)' }}
              >
                <div
                  className={`text-section-item w-full px-8 py-6 rounded-2xl opacity-0 invisible ${POSITIONS[s.horizontalPosition]} ${BACKGROUNDS[s.backgroundType]}`}
                  data-section-index={i}
                  style={{
                    color: s.textColor || '#FFFFFF',
                    backgroundColor: s.backgroundType === 'color' && s.backgroundColor ? `${s.backgroundColor}B3` : undefined,
                    overflow: 'hidden',
                  }}
                >
                  {isFilled.richText(s.subtitle) && (
                    <RichText
                      field={s.subtitle}
                      config={{
                        textColor: s.textColor,
                        textAlign: ALIGNS[s.horizontalPosition],
                        animated: false,
                        headingFont: 'font-averia-serif-libre',
                        bodyFont: 'font-averia-serif-libre',
                        sizeMode: 'display',
                      }}
                    />
                  )}
                  {isFilled.richText(s.title) && (
                    <RichText
                      field={s.title}
                      config={{
                        textColor: s.textColor,
                        textAlign: ALIGNS[s.horizontalPosition],
                        animated: false,
                        headingFont: 'font-bamba-bold',
                        bodyFont: 'font-bamba-bold',
                        sizeMode: 'display',
                      }}
                    />
                  )}
                  {isFilled.richText(s.description) && (
                    <RichText
                      field={s.description}
                      config={{
                        textColor: s.textColor,
                        textAlign: ALIGNS[s.horizontalPosition],
                        animated: false,
                        headingFont: 'font-averia-serif-libre',
                        bodyFont: 'font-averia-serif-libre',
                        maxWidth: '100%',
                        sizeMode: 'display',
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {showIndicator && loaded && !error && sections.length > 0 && indicatorVisible && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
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
