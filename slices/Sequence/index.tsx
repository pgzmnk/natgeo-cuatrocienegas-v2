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

/** Max Prismic text items used before band/timeline math; rest are ignored. */
const CAP = 8;

interface TextSection {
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
/**
 * Scroll / snap tuning: pick one profile. Higher `timelineScrub` = smoother eased timeline; higher
 * `scrollTrackScale` / `minSectionVh` = longer physical scroll per timeline progress.
 */
export type SequenceScrollProfileName = 'smooth' | 'mid' | 'coarse';

export const SEQUENCE_SCROLL_PROFILES: Record<
  SequenceScrollProfileName,
  {
    timelineScrub: number;
    snapDebounceMs: number;
    scrollTrackScale: number;
    minSectionVh: number;
    snapMinDelta: number;
    snapDurationSec: number;
  }
> = {
  smooth: {
    timelineScrub: 0.72,
    snapDebounceMs: 105,
    scrollTrackScale: 0.54,
    minSectionVh: 168,
    snapMinDelta: 0.02,
    snapDurationSec: 0.9,
  },
  mid: {
    timelineScrub: 0.08,
    snapDebounceMs: 78,
    scrollTrackScale: 0.42,
    minSectionVh: 140,
    snapMinDelta: 0.018,
    snapDurationSec: 0.85,
  },
  coarse: {
    timelineScrub: 0.22,
    snapDebounceMs: 55,
    scrollTrackScale: 0.3,
    minSectionVh: 118,
    snapMinDelta: 0.015,
    snapDurationSec: 0.8,
  },
};

/** Change to `'mid'` or `'coarse'` to compare feels. */
const ACTIVE_SEQUENCE_SCROLL_PROFILE: SequenceScrollProfileName = 'mid';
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
/**
 * When the second caption’s fade-in completes (end of 1→2 transition), this fraction of the video file
 * has played (12%); remainder of the file maps linearly to the rest of the timeline. UI/captions still
 * use raw timeline progress.
 */
const VIDEO_THROUGH_FIRST_GAP_VIDEO_FRACTION = 0.12;

/**
 * Map timeline progress (0–1) to video progress (0–1). From scroll start through the end of the
 * second caption’s fade-in, video reaches {@link VIDEO_THROUGH_FIRST_GAP_VIDEO_FRACTION} of the file;
 * after that, linear through the rest. Only used when `n >= 2` and `bands[1]` exists.
 */
function mapTimelineToVideoProgressThroughFirstGap(
  p: number,
  bands: ReturnType<typeof computeBands>,
): number {
  p = Math.min(1, Math.max(0, p));
  const b1 = bands[1];
  if (!b1) return p;
  const pEnd = (b1.start + b1.fadeInDur) / 100;
  const vEnd = VIDEO_THROUGH_FIRST_GAP_VIDEO_FRACTION;
  if (pEnd <= 1e-6) return p;
  if (p <= pEnd) {
    return (p / pEnd) * vEnd;
  }
  return vEnd + ((p - pEnd) / (1 - pEnd)) * (1 - vEnd);
}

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
  // No snap to the first caption’s center — avoids Lenis fighting scroll while moving toward item 2+.
  for (let i = 1; i < bands.length; i++) {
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
  const [activeTextIndex, setActiveTextIndex] = useState(0);
  const [sliceActive, setSliceActive] = useState(false);
  const navigateToTextItemRef = useRef<((index: number) => void) | null>(null);
  const [locale] = useState<SimpleLocale>(() =>
    typeof window === 'undefined' ? 'en' : document.documentElement.lang.startsWith('es') ? 'es' : 'en',
  );

  const sections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items.slice(0, CAP).map((item) => ({
      subtitle: item.subtitle ?? [],
      title: item.title ?? [],
      description: item.description ?? [],
      horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') ?? 'center',
      yPosition: 50 - ((item.y_position ?? 0) / 2),
      textColor: item.text_color ?? mainColor,
      textSize: (item.text_size as 'small' | 'medium' | 'large') ?? 'medium',
      backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') ?? 'transparent',
      backgroundColor: item.background_color ?? '#000000',
    }));
  }, [slice.primary.text_items, mainColor]);

  const hasText = sections.length > 0;

  useEffect(() => {
    setActiveTextIndex(0);
  }, [sections.length]);

  const scroll = SEQUENCE_SCROLL_PROFILES[ACTIVE_SEQUENCE_SCROLL_PROFILE];
  const sectionVh = Math.max(
    scroll.minSectionVh,
    Math.round(Math.max(2, sections.length) * 100 * scroll.scrollTrackScale),
  );
  const timelineScrub = scroll.timelineScrub;
  const snapDebounce = scroll.snapDebounceMs;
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

      const scrubVideoLinear = (progress: number) => {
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
          onEnter: (self) => { setSliceActive(true); emitProgress(self, self.progress, true); },
          onEnterBack: (self) => { setSliceActive(true); emitProgress(self, self.progress, true); },
          onLeave: (self) => {
            setSliceActive(false);
            emitProgress(self, self.progress, false);
            emitLeave();
          },
          onLeaveBack: (self) => {
            setSliceActive(false);
            emitProgress(self, self.progress, false);
            emitLeave();
          },
          onUpdate: (self) => {
            scrubVideoLinear(self.progress);
            emitProgress(self, self.progress, self.isActive);
          },
        });
        ScrollTrigger.refresh();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrubVideoLinear(st.progress);
          });
        });
        return () => st.kill();
      }

      const n = sections.length;
      const els = Array.from(inner.querySelectorAll<HTMLDivElement>('.seq-text'));
      textRefs.current = els;
      const bands = computeBands(n);
      const firstFadeOutEnd = bands[0].fadeOutStart + bands[0].fadeOutDur;

      const scrubVideo = (p: number) => {
        const vp = n >= 2 ? mapTimelineToVideoProgressThroughFirstGap(p, bands) : p;
        scrubVideoCurrentTime(video, vp, !!reverse);
      };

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
            setSliceActive(true);
            emitProgress(self, tl.totalProgress(), true);
          },
          onEnterBack: (self) => {
            setSliceActive(true);
            emitProgress(self, tl.totalProgress(), true);
          },
          onLeave: (self) => {
            setSliceActive(false);
            emitProgress(self, tl.totalProgress(), false);
            emitLeave();
          },
          onLeaveBack: (self) => {
            setSliceActive(false);
            emitProgress(self, tl.totalProgress(), false);
            emitLeave();
          },
        },
      });

      bands.forEach((b, i) => {
        const el = els[i];
        if (!el) return;
        if (i === 0) {
          tl.to(el, { autoAlpha: 0, y: -36, duration: b.fadeOutDur, ease: 'linear.in' }, b.fadeOutStart);
        } else {
          tl.set(el, { autoAlpha: 0, y: 32 }, 0);
          tl.fromTo(
            el,
            { autoAlpha: 0, y: 32 },
            { autoAlpha: 1, y: 0, duration: b.fadeInDur, ease: 'linear.out' },
            b.start,
          );
          tl.to(el, { autoAlpha: 0, y: -36, duration: b.fadeOutDur, ease: 'linear.in' }, b.fadeOutStart);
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
        const capIdx = sectionAt(p, n);
        setActiveTextIndex((prev) => (prev === capIdx ? prev : capIdx));
      };

      navigateToTextItemRef.current = (index: number) => {
        const st = tl.scrollTrigger;
        if (!lenis || !st || index < 0 || index >= n) return;
        const target = bands[index].snap01;
        const y = st.start + target * (st.end - st.start);
        lenis.scrollTo(y, {
          duration: scroll.snapDurationSec * 0.85,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        });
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
        if (Math.abs(target - p) < scroll.snapMinDelta) return;
        const y = st.start + target * (st.end - st.start);
        snapping = true;
        lenis.scrollTo(y, {
          duration: scroll.snapDurationSec,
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
        navigateToTextItemRef.current = null;
        setSliceActive(false);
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
        sectionVh,
        timelineScrub,
        snapDebounce,
        scroll,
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
                className={`absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]} section-cinematic-content`}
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
            className="absolute bottom-0 left-0 right-0 z-[var(--z-slice-progress)] pointer-events-none flex h-3 gap-2 md:gap-3"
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
        hasText &&
        sections.length > 1 &&
        loaded &&
        ready &&
        sliceActive &&
        createPortal(
          <div
            className="fixed bottom-6 right-6 z-[var(--z-overlay)] flex items-center gap-1 rounded-full border border-white/25 bg-black/35 p-1 shadow-lg backdrop-blur-md md:bottom-8 md:right-8"
            role="toolbar"
            aria-label="Caption navigation"
          >
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:pointer-events-none disabled:opacity-35"
              aria-label={getSequenceStrings(locale).prevCaption}
              disabled={activeTextIndex <= 0}
              onClick={() => navigateToTextItemRef.current?.(activeTextIndex - 1)}
            >
              <Icon icon="mdi:chevron-left" width={28} height={28} aria-hidden />
            </button>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:pointer-events-none disabled:opacity-35"
              aria-label={getSequenceStrings(locale).nextCaption}
              disabled={activeTextIndex >= sections.length - 1}
              onClick={() => navigateToTextItemRef.current?.(activeTextIndex + 1)}
            >
              <Icon icon="mdi:chevron-right" width={28} height={28} aria-hidden />
            </button>
          </div>,
          document.body,
        )}

      {typeof document !== 'undefined' &&
        videoUrl &&
        !loaded &&
        createPortal(
          <div
            role="status"
            aria-busy="true"
            aria-live="polite"
            className="fixed inset-0 z-[var(--z-loading)]"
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
