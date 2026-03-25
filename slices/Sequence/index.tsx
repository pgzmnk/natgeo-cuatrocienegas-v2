'use client';

import { FC, useRef, useState, useMemo, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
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
import { useScrollLock } from '@/hooks/useScrollLock';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export type SequenceProps = SliceComponentProps<Content.SequenceSlice>;

interface TextSection {
  startPercentage: number;
  subtitle: RichTextField;
  title: RichTextField;
  description: RichTextField;
  horizontalPosition: 'left' | 'center' | 'right';
  yPosition: number;
  textColor: string;
  textSize: 'small' | 'medium' | 'large';
  backgroundType: 'transparent' | 'color' | 'glassmorphism';
  backgroundColor: string;
}

// Text overlay band timing across 0–100 GSAP timeline
const FADE_IN_FRAC = 0.12; // fraction of each band width for fade-in; snap zone starts after fade-in ends
const FADE_OUT_START_FRAC = 0.72; // where fade-out begins within each band (fraction of band width from start)
const FADE_OUT_FRAC = 0.2; // fade-out duration as fraction of band width (capped before band end)
/** ScrollTrigger scrub: timeline (captions + video) eases toward scroll; video uses `tl.totalProgress()` so it stays in sync. */
const TIMELINE_SCRUB = 0.55;
const TIMELINE_SCRUB_COARSE = 0.22; // touch: shorter scrub so small swipes still move the pinned timeline
const SNAP_DEBOUNCE = 90; // ms after last scroll before snap runs (fine pointer)
const SNAP_DEBOUNCE_COARSE = 55; // shorter debounce on touch so snap fires sooner after a swipe
const SNAP_MIN_DELTA = 0.018; // if progress is within this of snap target, skip scrollTo (reduces jitter)
const SNAP_DURATION = 0.85; // seconds for Lenis scrollTo when snapping to caption center
const SCROLL_TRACK_SCALE = 0.48; // multiplies n×100vh track (n = text items); lower = less scroll to reach ScrollTrigger end
const SCROLL_TRACK_SCALE_COARSE = 0.30; // shorter track on touch so each swipe advances timeline progress more (cross snap gaps)
const MIN_SECTION_VH = 152; // minimum slice height (vh) so the scroll track is never too short for scrubbing
const MIN_SECTION_VH_COARSE = 118; // lower floor on touch so short sequences can use a tighter track than desktop min
/**
 * Optional EOF trim (frames at assumed FPS) to hide black tail on some files. `0` = full duration, no skipped content.
 */
const VIDEO_FRAME_SKIP = 5;
/**
 * `currentTime` is in seconds; browsers don’t expose per-file FPS. This is only used to turn
 * {@link VIDEO_FRAME_SKIP} into a seek range — not a wall-clock heuristic.
 */
const VIDEO_FPS_FOR_FRAME_MATH = 24;
/** Progress segments: scrubbed wave on the same timeline as captions (scroll-reversible). */
const PROGRESS_SEG_CLASS = 'seq-progress-seg';
/** Travel most of the viewport height (slightly under 100vh so motion reads clearly). */
const PROGRESS_SEG_WAVE_Y = '-92vh';
/** Timeline units for one segment’s vertical move (higher = slower, more scroll to complete it). */
const WAVE_SEGMENT_DURATION = 1.55;
/** Next segment starts after this fraction of the *previous* segment’s motion (1/10 = overlapping wave). */
const WAVE_FOLLOW_OFFSET_FRAC = 0.1;

function scrubVideoCurrentTime(video: HTMLVideoElement, progress: number, reverse: boolean) {
  // Require metadata + duration. Do not require HAVE_CURRENT_DATA (2): assigning currentTime starts a
  // seek and readyState often drops to HAVE_METADATA (1) until seeked — skipping those frames
  // stalled scrub and caused long black regions (see debug session 4a59f7).
  if (!isFinite(video.duration) || video.duration <= 0 || video.readyState < 1) {
    return;
  }
  const d = video.duration;
  const skipSec =
    VIDEO_FRAME_SKIP > 0 ? Math.min(VIDEO_FRAME_SKIP / VIDEO_FPS_FOR_FRAME_MATH, d * 0.45) : 0;
  const span = Math.max(0, d - skipSec);
  const t = reverse ? (1 - progress) * span : progress * span;
  // Avoid redundant seeks (same target) — reduces decoder churn without skipping intermediate frames.
  if (Math.abs(video.currentTime - t) < 1 / 1200) return;
  video.currentTime = t;
}

function computeBands(n: number) {
  const W = 100 / n;
  return Array.from({ length: n }, (_, i) => {
    const start = i * W;
    const fadeInEnd = start + W * FADE_IN_FRAC;
    const fadeOutStart = start + W * FADE_OUT_START_FRAC;
    const fadeOutEnd = Math.min(start + W * 0.98, fadeOutStart + W * FADE_OUT_FRAC);
    return {
      start,
      fadeInDur: W * FADE_IN_FRAC,
      fadeOutStart,
      fadeOutDur: fadeOutEnd - fadeOutStart,
      snap01: (start + W * 0.42) / 100,
      /** 0–1 timeline: only snap while text is in its readable “hold” (not fade in/out, not between captions). */
      snapZoneStart01: fadeInEnd / 100,
      snapZoneEnd01: fadeOutStart / 100,
    };
  });
}

function snapZoneIndexForProgress(p: number, bands: { snapZoneStart01: number; snapZoneEnd01: number }[]): number | null {
  for (let i = 0; i < bands.length; i++) {
    const { snapZoneStart01: lo, snapZoneEnd01: hi } = bands[i];
    if (p >= lo && p <= hi) return i;
  }
  return null;
}

function sectionAt(progress01: number, n: number) {
  const W = 100 / n;
  return Math.min(n - 1, Math.max(0, Math.floor((progress01 * 100) / W)));
}

const POS = {
  left: 'text-left max-w-2xl mr-auto',
  center: 'text-center max-w-5xl mx-auto',
  right: 'text-right max-w-2xl ml-auto',
};
const BG = {
  transparent: '',
  color: 'backdrop-blur-sm',
  glassmorphism: 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl',
};
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;
const ALIGN = { left: 'text-left' as const, center: 'text-center' as const, right: 'text-right' as const };

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const id = useId();
  const mainColor = (context as { mainColor?: string })?.mainColor ?? '#FFFFFF';
  const videoUrl = (slice.primary as Record<string, unknown>).video_url as string | undefined;
  const reverse = (slice.primary as Record<string, unknown>).reverse as boolean | undefined;
  const bgType = (slice.primary.background_type as string) ?? 'color';
  const bgColor = (slice.primary.background_color as string) ?? '#000000';
  const bgImage = slice.primary.background_image;
  const showIndicator = slice.primary.show_scroll_indicator ?? true;

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const textRefs = useRef<HTMLDivElement[]>([]);
  const indicatorShownRef = useRef(true);

  const [loaded, setLoaded] = useState(false);
  const [indicatorVisible, setIndicatorVisible] = useState(true);
  const [progressBarFilled, setProgressBarFilled] = useState(0);
  const [locale] = useState<SimpleLocale>(() =>
    typeof window === 'undefined' ? 'en' : document.documentElement.lang.startsWith('es') ? 'es' : 'en',
  );

  const sections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items
      .map((item) => ({
        startPercentage: item.start_percentage ?? 0,
        subtitle: item.subtitle ?? [],
        title: item.title ?? [],
        description: item.description ?? [],
        horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') ?? 'center',
        yPosition: 50 - ((item.y_position ?? 0) / 2),
        textColor: item.text_color ?? mainColor,
        textSize: (item.text_size as 'small' | 'medium' | 'large') ?? 'medium',
        backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') ?? 'transparent',
        backgroundColor: item.background_color ?? '#000000',
      }))
      .sort((a, b) => a.startPercentage - b.startPercentage);
  }, [slice.primary.text_items, mainColor]);

  const hasText = sections.length > 0;

  const [coarsePointer, setCoarsePointer] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setCoarsePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const scrollTrackScale = coarsePointer ? SCROLL_TRACK_SCALE_COARSE : SCROLL_TRACK_SCALE;
  const sectionVh = Math.max(
    coarsePointer ? MIN_SECTION_VH_COARSE : MIN_SECTION_VH,
    Math.round(Math.max(2, sections.length) * 100 * scrollTrackScale),
  );
  const timelineScrub = coarsePointer ? TIMELINE_SCRUB_COARSE : TIMELINE_SCRUB;
  const snapDebounce = coarsePointer ? SNAP_DEBOUNCE_COARSE : SNAP_DEBOUNCE;
  const ready = useHydrationReady(loaded);

  const blockUntilVideo = !!videoUrl && !loaded;
  useScrollLock(blockUntilVideo);

  useEffect(() => {
    if (!videoUrl) {
      setLoaded(true);
      return;
    }
    if (!loaded) {
      const lenis = (window as { lenis?: { stop: () => void; start: () => void } }).lenis;
      lenis?.stop();
      return () => {
        lenis?.start();
      };
    }
  }, [videoUrl, loaded]);

  // Video ready
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;
    const onReady = () => setLoaded(true);
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('canplaythrough', onReady, { once: true });
    return () => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplaythrough', onReady);
    };
  }, [videoUrl]);

  // Align to the start of this slice and refresh ScrollTrigger so the first slide matches scroll.
  useEffect(() => {
    if (!loaded || !videoUrl) return;
    const el = containerRef.current;
    if (!el) return;
    const y = el.offsetTop;
    const lenis = (window as { lenis?: { scrollTo: (t: number, opts?: { immediate?: boolean }) => void } }).lenis;
    const run = () => {
      lenis?.scrollTo(y, { immediate: true });
      ScrollTrigger.refresh();
    };
    requestAnimationFrame(() => {
      requestAnimationFrame(run);
    });
  }, [loaded, videoUrl]);

  // iOS touch unlock: Safari requires play/pause before currentTime seeking works
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      video.play().catch(() => { });
      video.pause();
    }
  }, []);

  const emitProgress = useCallback(
    (st: ScrollTrigger, progress01: number, active: boolean) => {
      if (typeof window === 'undefined') return;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const n = sections.length;
      window.dispatchEvent(
        new CustomEvent('pinnedscroll:progress', {
          detail: {
            id,
            currentIndex: n > 0 ? sectionAt(progress01, n) : 0,
            totalItems: Math.max(1, n),
            sectionStart: maxScroll > 0 ? st.start / maxScroll : 0,
            sectionEnd: maxScroll > 0 ? st.end / maxScroll : 1,
            isActive: active,
          },
        }),
      );
    },
    [id, sections.length],
  );

  const emitLeave = useCallback(() => {
    window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id } }));
  }, [id]);

  useGSAP(
    () => {
      if (!ready || !loaded) return;
      const container = containerRef.current;
      const inner = innerRef.current;
      const video = videoRef.current;
      if (!container || !inner || !video) return;

      const scrubVideo = (progress: number) => {
        scrubVideoCurrentTime(video, progress, !!reverse);
      };

      if (!hasText) {
        const st = ScrollTrigger.create({
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          pin: inner,
          pinSpacing: false,
          invalidateOnRefresh: true,
          onEnter: (self) => emitProgress(self, self.progress, true),
          onEnterBack: (self) => emitProgress(self, self.progress, true),
          onLeave: (self) => {
            emitProgress(self, self.progress, false);
            emitLeave();
          },
          onLeaveBack: (self) => {
            emitProgress(self, self.progress, false);
            emitLeave();
          },
          onUpdate: (self) => {
            scrubVideo(self.progress);
            emitProgress(self, self.progress, self.isActive);
          },
        });
        ScrollTrigger.refresh();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrubVideo(st.progress);
          });
        });
        return () => st.kill();
      }

      const n = sections.length;
      const els = Array.from(inner.querySelectorAll<HTMLDivElement>('.seq-text'));
      textRefs.current = els;
      const bands = computeBands(n);
      const firstFadeOutEnd = bands[0].fadeOutStart + bands[0].fadeOutDur;

      const progressSegs = () =>
        Array.from(inner.querySelectorAll<HTMLElement>(`.${PROGRESS_SEG_CLASS}`));

      els.forEach((el, i) => gsap.set(el, { autoAlpha: i === 0 ? 1 : 0, y: i === 0 ? 0 : 32, zIndex: 10 + i }));

      type Lenis = {
        scrollTo: (n: number, o?: { duration?: number; easing?: (t: number) => number; onComplete?: () => void }) => void;
        on: (e: 'scroll', fn: () => void) => () => void;
      };
      const lenis = (window as { lenis?: Lenis }).lenis;
      let snapTimer: ReturnType<typeof setTimeout>;
      let snapping = false;

      let tl!: gsap.core.Timeline;
      let flushRaf = 0;

      tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          pin: inner,
          pinSpacing: false,
          scrub: timelineScrub,
          invalidateOnRefresh: true,
          onEnter: (self) => {
            emitProgress(self, tl.totalProgress(), true);
          },
          onEnterBack: (self) => {
            emitProgress(self, tl.totalProgress(), true);
          },
          onLeave: (self) => {
            emitProgress(self, tl.totalProgress(), false);
            emitLeave();
          },
          onLeaveBack: (self) => {
            emitProgress(self, tl.totalProgress(), false);
            emitLeave();
          },
        },
      });

      bands.forEach((b, i) => {
        const el = els[i];
        if (!el) return;
        if (i === 0) {
          tl.to(el, { autoAlpha: 0, y: -36, duration: b.fadeOutDur, ease: 'power3.in' }, b.fadeOutStart);
        } else {
          tl.set(el, { autoAlpha: 0, y: 32 }, 0);
          tl.fromTo(
            el,
            { autoAlpha: 0, y: 32 },
            { autoAlpha: 1, y: 0, duration: b.fadeInDur, ease: 'power3.out' },
            b.start,
          );
          tl.to(el, { autoAlpha: 0, y: -36, duration: b.fadeOutDur, ease: 'power3.in' }, b.fadeOutStart);
        }
      });

      const segsWave = progressSegs();
      let timelineEnd = 100;
      if (segsWave.length === n && n > 0) {
        const waveStart = bands[n - 1].fadeOutStart + bands[n - 1].fadeOutDur;
        const eachDur = WAVE_SEGMENT_DURATION;
        const staggerEach = eachDur * WAVE_FOLLOW_OFFSET_FRAC;
        const waveSpan = staggerEach * Math.max(0, n - 1) + eachDur;
        const waveEnd = waveStart + waveSpan;
        timelineEnd = Math.max(100, waveEnd + 0.05);
        gsap.set(segsWave, { y: 0, opacity: 1 });
        tl.fromTo(
          segsWave,
          { y: 0, opacity: 1 },
          {
            y: PROGRESS_SEG_WAVE_Y,
            opacity: 0,
            stagger: { each: staggerEach, from: 'start' },
            duration: eachDur,
            ease: 'none',
          },
          waveStart,
        );
      }

      tl.to({}, { duration: 0.001 }, timelineEnd);

      const flushTimelineUi = () => {
        flushRaf = 0;
        const st = tl.scrollTrigger;
        if (!st) return;
        const p = tl.totalProgress();
        scrubVideo(p);
        emitProgress(st, p, st.isActive);
        const show = p * 100 < firstFadeOutEnd + 0.5;
        if (show !== indicatorShownRef.current) {
          indicatorShownRef.current = show;
          setIndicatorVisible(show);
        }
        setProgressBarFilled(Math.min(n, sectionAt(p, n) + 1));
      };

      const queueTimelineFlush = () => {
        if (flushRaf) return;
        flushRaf = requestAnimationFrame(flushTimelineUi);
      };

      tl.eventCallback('onUpdate', queueTimelineFlush);

      const trySnap = () => {
        if (!lenis || snapping) return;
        const st = tl.scrollTrigger;
        if (!st?.isActive) return;
        const p = st.progress;
        if (p < 0.03 || p > 0.97) return;
        const zoneIdx = snapZoneIndexForProgress(p, bands);
        if (zoneIdx === null) return;
        const target = bands[zoneIdx].snap01;
        if (Math.abs(target - p) < SNAP_MIN_DELTA) return;
        const y = st.start + target * (st.end - st.start);
        snapping = true;
        lenis.scrollTo(y, {
          duration: SNAP_DURATION,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          onComplete: () => {
            snapping = false;
          },
        });
      };

      const unsub = lenis?.on('scroll', () => {
        if (snapping) return;
        clearTimeout(snapTimer);
        snapTimer = setTimeout(trySnap, snapDebounce);
      });

      ScrollTrigger.refresh();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          flushTimelineUi();
        });
      });

      return () => {
        if (flushRaf) cancelAnimationFrame(flushRaf);
        tl.eventCallback('onUpdate', null);
        clearTimeout(snapTimer);
        unsub?.();
        gsap.killTweensOf(progressSegs());
        tl.kill();
        textRefs.current = [];
      };
    },
    {
      scope: containerRef,
      dependencies: [
        ready,
        loaded,
        hasText,
        sections,
        reverse,
        emitProgress,
        emitLeave,
        coarsePointer,
        sectionVh,
        timelineScrub,
        snapDebounce,
      ],
    },
  );

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url}
      className="relative w-full"
      style={{ minHeight: `${sectionVh}vh`, backgroundColor: bgColor, isolation: 'isolate' }}
    >
      <div ref={innerRef} className="w-full overflow-hidden" style={{ backgroundColor: bgColor, height: '100dvh' }}>
        {bgType === 'image' && bgImage && 'url' in bgImage && bgImage.url && (
          <div className="absolute inset-0 z-0">
            <Image src={bgImage.url!} alt="" fill className="object-cover" priority />
          </div>
        )}

        {videoUrl && (
          <video
            ref={videoRef}
            src={videoUrl}
            className="absolute inset-0 w-full h-full object-cover z-10"
            muted
            playsInline
            preload="auto"
          />
        )}

        {hasText && (
          <div className={`absolute inset-0 z-20 pointer-events-none ${!ready ? 'opacity-0 invisible' : ''}`}>
            {sections.map((s, i) => (
              <div
                key={i}
                className={`absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]} px-6 md:px-10 lg:px-16`}
                style={{ top: `${s.yPosition}%`, transform: 'translateY(-50%)' }}
              >
                <div
                  className={`seq-text w-full px-8 py-6 rounded-2xl opacity-0 invisible ${POS[s.horizontalPosition]} ${BG[s.backgroundType]}`}
                  style={{
                    color: s.textColor,
                    backgroundColor:
                      s.backgroundType === 'color' && s.backgroundColor ? `${s.backgroundColor}B3` : undefined,
                    overflow: 'hidden',
                    // Hairline dark shadow for legibility on bright video frames (minimal blur / offset).
                    textShadow: '0 0.5px 0.75px rgba(0, 0, 0, 0.57)',
                  }}
                >
                  {isFilled.richText(s.subtitle) && (
                    <RichText
                      field={s.subtitle}
                      config={{
                        textColor: s.textColor,
                        textAlign: ALIGN[s.horizontalPosition],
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
                        textAlign: ALIGN[s.horizontalPosition],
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
                        textAlign: ALIGN[s.horizontalPosition],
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

        {loaded && ready && hasText && sections.length > 0 && (
          <div
            className="absolute bottom-0 left-0 right-0 z-[25] pointer-events-none flex h-3 gap-2 md:gap-3"
            aria-hidden
          >
            {Array.from({ length: sections.length }, (_, i) => (
              <div
                key={i}
                className={`min-w-0 flex-1 ${PROGRESS_SEG_CLASS}`}
                style={{
                  backgroundColor:
                    i < progressBarFilled
                      ? 'var(--color-pink)'
                      : 'color-mix(in srgb, var(--color-pink) 26%, transparent)',
                }}
              />
            ))}
          </div>
        )}

        {showIndicator && loaded && hasText && indicatorVisible && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="flex flex-col items-center gap-2">
              <Icon
                icon="material-symbols:swipe-up-rounded"
                className="text-white animate-bounce md:hidden"
                width="32"
                height="32"
              />
              <Icon
                icon="guidance:down-arrow"
                className="text-white animate-bounce hidden md:block"
                width="32"
                height="32"
              />
              <span className="text-white text-sm font-averia-serif-libre tracking-wide md:hidden">
                {getSequenceStrings(locale).swipe}
              </span>
              <span className="text-white text-sm font-averia-serif-libre tracking-wide hidden md:block">
                {getSequenceStrings(locale).scroll}
              </span>
            </div>
          </div>
        )}
      </div>

      {typeof document !== 'undefined' &&
        videoUrl &&
        !loaded &&
        createPortal(
          <div
            role="status"
            aria-busy="true"
            aria-live="polite"
            className="fixed inset-0 z-[500]"
            style={{ backgroundColor: bgColor }}
          >
            <span className="sr-only">{getSequenceStrings(locale).loading}</span>
          </div>,
          document.body,
        )}
    </section>
  );
};

export default Sequence;
