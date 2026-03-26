'use client';

import { FC, useState, useRef, useEffect, useMemo } from "react";
import { Content, ImageField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { createPortal } from 'react-dom';
import gsap from "gsap";
import { useKeenSlider, KeenSliderInstance } from "keen-slider/react";
import "keen-slider/keen-slider.min.css";
import { useScrollLock } from "@/hooks/useScrollLock";

export type GalleryCarouselProps = SliceComponentProps<Content.GalleryCarouselSlice>;

type ImageItem = { image: ImageField };
type CopyrightMeta = Record<string, string>;

const ANIMATION = { duration: 25000, easing: (t: number) => t };

// Convert snake_case to Title Case (e.g., "taken_by" -> "Taken By")
const toTitleCase = (str: string) =>
  str.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

function parseCopyright(str?: string | null): CopyrightMeta {
  const result: CopyrightMeta = {};
  if (!str) return result;
  for (const line of str.split('\n')) {
    // Remove leading "- " if present (YAML format)
    const cleaned = line.replace(/^-\s*/, '').trim();
    const colonIdx = cleaned.indexOf(':');
    if (colonIdx === -1) continue;
    const key = cleaned.substring(0, colonIdx).trim();
    const value = cleaned.substring(colonIdx + 1).trim();
    if (key && value) {
      result[key] = value;
    }
  }
  return result;
}

const Chevron: FC<{ dir: 'l' | 'r'; size?: number }> = ({ dir, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d={dir === 'l' ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const AnimatedElement: FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({ children, delay = 0, className = "" }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) {
      gsap.fromTo(ref.current, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, delay, ease: "power2.out" });
    }
  }, [delay]);
  return <span ref={ref} className={`inline-flex opacity-0 ${className}`}>{children}</span>;
};

const MetaField: FC<{ fieldKey: string; value: string; className?: string; animate?: boolean; delay?: number }> = ({ fieldKey, value, className = "mb-6", animate = false, delay = 0 }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (animate && ref.current) {
      gsap.fromTo(ref.current, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5, delay, ease: "power2.out" });
    }
  }, [animate, delay]);

  return (
    <div ref={ref} className={`${className} ${animate ? 'opacity-0' : ''}`}>
      <p className="text-[0.625rem] text-white/40 uppercase tracking-widest mb-1">{toTitleCase(fieldKey)}</p>
      <p className="text-sm font-light">{value}</p>
    </div>
  );
};

const GalleryCarousel: FC<GalleryCarouselProps> = ({ slice }) => {
  const images = useMemo(() => (slice.primary?.images || []) as ImageItem[], [slice.primary?.images]);
  const total = images.length;
  const infiniteImages = useMemo(() => Array(10).fill(images).flat(), [images]);

  const [isPaused, setIsPaused] = useState(false);
  const [modal, setModal] = useState<{ index: number; rect: DOMRect } | null>(null);
  const [showUI, setShowUI] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isShort, setIsShort] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const clickedRef = useRef<HTMLElement | null>(null);
  const imgRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const stateRef = useRef({ isPaused: false, isModalOpen: false, isDragging: false });
  const clickStartRef = useRef<{ x: number; y: number } | null>(null);

  const moveSlider = (s: KeenSliderInstance) => {
    const { isPaused, isModalOpen, isDragging } = stateRef.current;
    if (!isPaused && !isModalOpen && !isDragging) {
      s.moveToIdx(s.track.details.abs + 5, true, ANIMATION);
    }
  };

  const [sliderRef, instanceRef] = useKeenSlider<HTMLDivElement>({
    loop: true,
    mode: "free",
    renderMode: "performance",
    drag: true,
    slides: { perView: "auto", spacing: 0 },
    created: moveSlider,
    updated(s) { if (!stateRef.current.isDragging) moveSlider(s); },
    animationEnded(s) { if (!stateRef.current.isDragging) moveSlider(s); },
    dragStarted() { stateRef.current.isDragging = true; },
    dragEnded(s) {
      stateRef.current.isDragging = false;
      setTimeout(() => moveSlider(s), 100);
    },
  });

  const togglePause = () => {
    const newPaused = !isPaused;
    setIsPaused(newPaused);
    stateRef.current.isPaused = newPaused;
    if (newPaused) {
      instanceRef.current?.animator.stop();
    } else if (instanceRef.current) {
      moveSlider(instanceRef.current);
    }
  };

  useEffect(() => {
    stateRef.current.isModalOpen = modal !== null;
    if (modal) {
      instanceRef.current?.animator.stop();
    } else if (!isPaused && instanceRef.current) {
      moveSlider(instanceRef.current);
    }
  }, [modal, isPaused, instanceRef]);

  const isOpen = modal !== null;
  const idx = modal?.index ?? 0;
  const current = images[idx];
  const meta = parseCopyright(current?.image?.copyright);
  const metaEntries = Object.entries(meta);
  const hasMeta = metaEntries.length > 0;

  useScrollLock(isOpen);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth, h = window.innerHeight;
      setIsMobile(w < 768);
      setIsShort(h < 500 || (w > h && h < 600 && w < 1024));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const calcTarget = (rect: DOMRect) => {
    const vh = window.innerHeight, vw = window.innerWidth;
    const mobile = vw < 768, short = vh < 500 || (vw > vh && vh < 600 && vw < 1024);
    const sidebar = mobile ? 0 : 320, pad = mobile ? 16 : 0;
    const panel = mobile ? (short ? 56 : Math.min(vh * 0.3, 200)) : 0;
    const maxH = mobile ? (short ? vh * 0.7 : vh * 0.55) : vh * 0.85;
    const maxW = mobile ? vw - pad * 2 : vw * 0.55;
    const ratio = rect.width / rect.height;
    let h = maxH, w = h * ratio;
    if (w > maxW) { w = maxW; h = w / ratio; }
    const available = mobile ? vh - panel : vh;
    return {
      top: mobile ? Math.max(8, (available - h) / 2) : (vh - h) / 2,
      left: mobile ? (vw - w) / 2 : (vw - w - sidebar) / 2,
      width: w, height: h
    };
  };

  const openModal = (index: number, el: HTMLElement) => {
    if (busyRef.current || modal) return;
    clickedRef.current = el;
    el.style.opacity = '0';
    setModal({ index, rect: el.getBoundingClientRect() });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    clickStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (index: number, el: HTMLElement, e: React.MouseEvent) => {
    if (clickStartRef.current) {
      const dx = Math.abs(e.clientX - clickStartRef.current.x);
      const dy = Math.abs(e.clientY - clickStartRef.current.y);
      if (dx > 5 || dy > 5) return clickStartRef.current = null;
    }
    clickStartRef.current = null;
    openModal(index, el);
  };

  useEffect(() => {
    if (!modal || !imgRef.current || !bgRef.current) return;
    const { rect } = modal;
    const target = calcTarget(rect);
    busyRef.current = true;
    gsap.set(imgRef.current, { position: 'fixed', top: rect.top, left: rect.left, width: rect.width, height: rect.height, zIndex: 10000 });
    gsap.set(bgRef.current, { opacity: 0 });
    gsap.to(bgRef.current, { opacity: 1, duration: 0.5, ease: "power2.out" });
    gsap.to(imgRef.current, {
      ...target, duration: 0.6, ease: "power2.out",
      onComplete: () => { setShowUI(true); busyRef.current = false; }
    });
  }, [modal]);

  const close = () => {
    if (busyRef.current || !modal || !imgRef.current || !bgRef.current) return;
    const { rect } = modal;
    busyRef.current = true;
    setShowUI(false);
    gsap.to(imgRef.current, {
      top: rect.top, left: rect.left, width: rect.width, height: rect.height,
      duration: 0.5, delay: 0.1, ease: "power2.inOut",
      onComplete: () => {
        if (clickedRef.current) { clickedRef.current.style.opacity = '1'; clickedRef.current = null; }
        setModal(null);
        setExpanded(false);
        busyRef.current = false;
      }
    });
    gsap.to(bgRef.current, { opacity: 0, duration: 0.4, delay: 0.15, ease: "power2.in" });
  };

  const nav = (dir: 1 | -1) => {
    if (busyRef.current || !modal || !imgRef.current) return;
    const next = (idx + dir + total) % total;
    busyRef.current = true;
    gsap.to(imgRef.current, {
      opacity: 0, duration: 0.2, ease: "power2.in",
      onComplete: () => {
        if (clickedRef.current) { clickedRef.current.style.opacity = '1'; clickedRef.current = null; }
        setModal({ ...modal, index: next });
        gsap.to(imgRef.current, { opacity: 1, duration: 0.2, ease: "power2.out", onComplete: () => { busyRef.current = false; } });
      }
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') nav(-1);
      else if (e.key === 'ArrowRight') nav(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!total) return null;

  const counter = `${idx + 1} of ${total}`;

  return (
    <>
      <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="relative w-full bg-transparent">
        <div ref={sliderRef} className="keen-slider cursor-grab active:cursor-grabbing">
          {infiniteImages.map((item, i) => (
            <div
              key={i}
              className="keen-slider__slide !min-w-fit !max-w-fit relative h-[50vh] md:h-[75vh] cursor-pointer group"
              onPointerDown={handlePointerDown}
              onClick={e => handleClick(i % total, e.currentTarget, e)}
            >
              <PrismicNextImage field={item.image} className="h-full w-auto object-cover" loading={i < 5 ? "eager" : "lazy"} fallbackAlt="" />
              <button
                className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-all duration-300"
                onClick={e => { e.stopPropagation(); openModal(i % total, e.currentTarget.parentElement!); }}
                aria-label="View fullscreen"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          ))}
        </div>

        <div className="flex justify-end items-center p-6">
          <button
            onClick={togglePause}
            className="bg-black/60 hover:bg-black/80 backdrop-blur-sm border border-black/20 text-white p-3 rounded-full transition-all duration-300"
            aria-label={isPaused ? "Play" : "Pause"}
          >
            {isPaused
              ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
              : <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="6" y="5" width="4" height="14" fill="currentColor" /><rect x="14" y="5" width="4" height="14" fill="currentColor" /></svg>
            }
          </button>
        </div>
      </section>

      {isOpen && current && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[var(--z-modal)]">
          <div ref={bgRef} onClick={close} className="absolute inset-0 bg-black/95" />
          <div ref={imgRef} className="overflow-hidden">
            <PrismicNextImage field={current.image} className="w-full h-full object-cover" loading="eager" fallbackAlt="" />
          </div>

          {/* Close button */}
          {showUI && (
            <div className={`fixed top-6 z-[var(--z-modal-chrome)] ${isMobile ? 'right-6' : 'right-[344px]'}`}>
              <button onClick={close} aria-label="Close" className="p-2 text-white/60 hover:text-white cursor-pointer">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              </button>
            </div>
          )}

          {/* Desktop sidebar */}
          {!isMobile && (
            <div className="fixed top-0 right-0 w-80 h-dvh z-[var(--z-modal-sidebar)] flex items-center bg-black/60 backdrop-blur-lg border-l border-white/10">
              <div className="px-8 w-full text-white">
                {showUI && (
                  <>
                    {hasMeta ? (
                      metaEntries.map(([key, value], i) => (
                        <MetaField key={key} fieldKey={key} value={value} animate delay={i * 0.1} />
                      ))
                    ) : (
                      <MetaField fieldKey="image" value={counter} animate delay={0} />
                    )}
                    <div className="pt-6 border-t border-white/10">
                      <AnimatedElement delay={metaEntries.length * 0.1 + 0.1} className="text-[0.6875rem] text-white/30">{counter}</AnimatedElement>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Mobile meta panel */}
          {isMobile && showUI && (
            <div className="fixed bottom-0 left-0 right-0 z-[var(--z-modal-sidebar)] bg-black/95 backdrop-blur-xl border-t border-white/10 overflow-y-auto" style={{ maxHeight: isShort && !expanded ? 56 : '45vh' }}>
              {isShort && !expanded ? (
                <div className="flex items-center justify-between px-4 py-3 text-white h-14">
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-white/50">{counter}</span>
                    {metaEntries[0] && <span className="text-xs text-white/70">{metaEntries[0][1]}</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    {hasMeta && (
                      <button onClick={() => setExpanded(true)} aria-label="Info" className="p-2 text-white/60 hover:text-white">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" /><path d="M12 16v-4M12 8h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                      </button>
                    )}
                    <button onClick={() => nav(-1)} aria-label="Previous" className="p-2 text-white/60 hover:text-white"><Chevron dir="l" /></button>
                    <button onClick={() => nav(1)} aria-label="Next" className="p-2 text-white/60 hover:text-white"><Chevron dir="r" /></button>
                  </div>
                </div>
              ) : (
                <div className={`p-5 text-white ${isShort ? 'pt-4 pb-3 px-4' : ''}`}>
                  {isShort && expanded && (
                    <button onClick={() => setExpanded(false)} aria-label="Collapse" className="flex justify-center w-full pb-3 text-white/40 hover:text-white/60">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  )}
                  {hasMeta ? (
                    metaEntries.map(([key, value], i, arr) => (
                      <MetaField key={key} fieldKey={key} value={value} className={i === arr.length - 1 ? "mb-0" : "mb-2.5"} animate delay={i * 0.1} />
                    ))
                  ) : (
                    <MetaField fieldKey="image" value={counter} className="mb-3" animate delay={0} />
                  )}
                  <div className="flex items-center justify-between pt-3 border-t border-white/10">
                    <AnimatedElement delay={metaEntries.length * 0.1 + 0.05} className="text-[0.6875rem] text-white/30">{counter}</AnimatedElement>
                    <div className="flex items-center gap-1">
                      <button onClick={() => nav(-1)} aria-label="Previous" className="p-2 text-white/60 hover:text-white"><Chevron dir="l" size={22} /></button>
                      <button onClick={() => nav(1)} aria-label="Next" className="p-2 text-white/60 hover:text-white"><Chevron dir="r" size={22} /></button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Desktop navigation */}
          {!isMobile && showUI && (
            <div className="fixed bottom-0 left-0 right-80 flex justify-center items-center gap-8 p-6 z-[var(--z-modal-sidebar)]">
              <button onClick={() => nav(-1)} aria-label="Previous" className="flex items-center gap-2 p-2 text-white/60 hover:text-white">
                <AnimatedElement delay={0.1}><Chevron dir="l" /></AnimatedElement>
                <AnimatedElement delay={0.15} className="text-xs">Previous</AnimatedElement>
              </button>
              <div className="w-px h-4 bg-white/20" />
              <button onClick={() => nav(1)} aria-label="Next" className="flex items-center gap-2 p-2 text-white/60 hover:text-white">
                <AnimatedElement delay={0.15} className="text-xs">Next</AnimatedElement>
                <AnimatedElement delay={0.2}><Chevron dir="r" /></AnimatedElement>
              </button>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
};

export default GalleryCarousel;
