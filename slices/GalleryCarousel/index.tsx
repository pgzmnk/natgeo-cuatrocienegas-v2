'use client';

import { FC, useState, useRef, useEffect } from "react";
import { Content, ImageField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import Marquee from "react-fast-marquee";
import { createPortal } from 'react-dom';
import gsap from "gsap";
import { useScrollLock } from "@/hooks/useScrollLock";

export type GalleryCarouselProps = SliceComponentProps<Content.GalleryCarouselSlice>;

type ImageItem = { image: ImageField };
type Copyright = { takenBy: string | null; location: string | null; date: string | null };

const BTN_STYLE = { background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.6)', padding: 8, display: 'flex', alignItems: 'center', gap: 8 } as const;
const LABEL_STYLE = { fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 } as const;

function parseCopyright(str?: string | null): Copyright {
  const result: Copyright = { takenBy: null, location: null, date: null };
  if (!str) return result;
  for (const line of str.split('\n')) {
    const l = line.trim(), k = l.toLowerCase();
    if (k.startsWith('taken by:')) result.takenBy = l.substring(9).trim();
    else if (k.startsWith('location:')) result.location = l.substring(9).trim();
    else if (k.startsWith('date:')) result.date = l.substring(5).trim();
  }
  return result;
}

const Chevron: FC<{ dir: 'l' | 'r'; size?: number }> = ({ dir, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d={dir === 'l' ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const MetaField: FC<{ label: string; value: string | null; mb?: number; fs?: number }> = ({ label, value, mb = 24, fs = 14 }) => value ? (
  <div style={{ marginBottom: mb }}>
    <p style={LABEL_STYLE}>{label}</p>
    <p style={{ fontSize: fs, fontWeight: 300 }}>{value}</p>
  </div>
) : null;

const GalleryCarousel: FC<GalleryCarouselProps> = ({ slice }) => {
  const images = (slice.primary?.images || []) as ImageItem[];
  const total = images.length;

  const [isPaused, setIsPaused] = useState(false);
  const [modal, setModal] = useState<{ index: number; rect: DOMRect } | null>(null);
  const [showUI, setShowUI] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isShort, setIsShort] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const clickedRef = useRef<HTMLElement | null>(null);
  const imgRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const isOpen = modal !== null;
  const idx = modal?.index ?? 0;
  const current = images[idx];
  const copyright = current?.image?.copyright;
  const meta = parseCopyright(copyright);
  const hasMeta = !!(meta.takenBy || meta.location || meta.date);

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
    const mobile = vw < 768;
    const short = vh < 500 || (vw > vh && vh < 600 && vw < 1024);
    const sidebar = mobile ? 0 : 320;
    const pad = mobile ? 16 : 0;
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
      width: w,
      height: h
    };
  };

  const open = (index: number, el: HTMLElement) => {
    if (busy.current || isOpen) return;
    clickedRef.current = el;
    el.style.opacity = '0';
    setModal({ index, rect: el.getBoundingClientRect() });
    setIsPaused(true);
  };

  useEffect(() => {
    if (!modal || !imgRef.current || !bgRef.current || !uiRef.current) return;
    const { rect } = modal;
    const target = calcTarget(rect);

    busy.current = true;
    gsap.set(imgRef.current, { position: 'fixed', top: rect.top, left: rect.left, width: rect.width, height: rect.height, zIndex: 10000 });
    gsap.set(bgRef.current, { opacity: 0 });
    gsap.set(uiRef.current, { opacity: 0, x: 15 });

    gsap.to(bgRef.current, { opacity: 1, duration: 0.5, ease: "power2.out" });
    gsap.to(imgRef.current, {
      ...target, duration: 0.6, ease: "power2.out",
      onComplete: () => {
        setShowUI(true);
        gsap.to(uiRef.current, { opacity: 1, x: 0, duration: 0.35, ease: "power2.out", onComplete: () => { busy.current = false; } });
      }
    });
  }, [modal]);

  const close = () => {
    if (busy.current || !modal || !imgRef.current || !bgRef.current || !uiRef.current) return;
    const { rect } = modal;

    busy.current = true;
    setShowUI(false);
    gsap.to(uiRef.current, { opacity: 0, x: 15, duration: 0.2, ease: "power2.in" });
    gsap.to(imgRef.current, {
      top: rect.top, left: rect.left, width: rect.width, height: rect.height,
      duration: 0.5, delay: 0.1, ease: "power2.inOut",
      onComplete: () => {
        if (clickedRef.current) { clickedRef.current.style.opacity = '1'; clickedRef.current = null; }
        setModal(null);
        setIsPaused(false);
        setExpanded(false);
        busy.current = false;
      }
    });
    gsap.to(bgRef.current, { opacity: 0, duration: 0.4, delay: 0.15, ease: "power2.in" });
  };

  const nav = (dir: 1 | -1) => {
    if (busy.current || !modal || !imgRef.current) return;
    const next = (idx + dir + total) % total;

    busy.current = true;
    gsap.to(imgRef.current, {
      opacity: 0, duration: 0.2, ease: "power2.in",
      onComplete: () => {
        if (clickedRef.current) { clickedRef.current.style.opacity = '1'; clickedRef.current = null; }
        setModal({ ...modal, index: next });
        gsap.to(imgRef.current, { opacity: 1, duration: 0.2, ease: "power2.out", onComplete: () => { busy.current = false; } });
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
      <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="relative w-full bg-transparent">
        <div className="relative overflow-hidden">
          <Marquee speed={50} gradient={false} pauseOnHover play={!isPaused} className="overflow-hidden">
            {images.map((item, i) => (
              <div key={i} className="relative h-[50vh] md:h-[75vh] cursor-pointer group" onClick={e => open(i, e.currentTarget)}>
                <PrismicNextImage field={item.image} className="h-full w-auto object-cover" priority={i < 3} fallbackAlt="" />
                <button
                  className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-all duration-300"
                  onClick={e => { e.stopPropagation(); open(i, e.currentTarget.parentElement!); }}
                  aria-label="View fullscreen"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ))}
          </Marquee>
        </div>
        <div className="flex justify-end p-6">
          <button
            onClick={() => !isOpen && setIsPaused(p => !p)}
            className="bg-black/60 hover:bg-black/20 backdrop-blur-sm border border-black/20 text-white p-3 rounded-full transition-all duration-300"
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
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999 }}>
          <div ref={bgRef} onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.95)' }} />
          <div ref={imgRef} style={{ overflow: 'hidden' }}>
            <PrismicNextImage field={current.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} priority fallbackAlt="" />
          </div>

          <div ref={uiRef} style={{ position: 'fixed', top: 24, right: isMobile ? 24 : 344, zIndex: 10003 }}>
            <button onClick={close} aria-label="Close" style={BTN_STYLE}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          </div>

          {showUI && !isMobile && (
            <div style={{ position: 'fixed', top: 0, right: 0, width: 320, height: '100vh', zIndex: 10002, display: 'flex', alignItems: 'center', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', borderLeft: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ padding: '0 32px', width: '100%', color: 'white' }}>
                {hasMeta ? (
                  <>
                    <MetaField label="Photographer" value={meta.takenBy} />
                    <MetaField label="Location" value={meta.location} />
                    <MetaField label="Date" value={meta.date} />
                  </>
                ) : (
                  <MetaField label="Image" value={counter} />
                )}
                <div style={{ paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{counter}</p>
                </div>
              </div>
            </div>
          )}

          {showUI && isMobile && (
            <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 10002, background: 'rgba(0,0,0,0.95)', backdropFilter: 'blur(12px)', borderTop: '1px solid rgba(255,255,255,0.1)', transition: 'max-height 0.3s ease-out', maxHeight: isShort && !expanded ? 56 : '45vh', overflowY: 'auto' }}>
              {isShort && !expanded ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', color: 'white', height: 56 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>{counter}</span>
                    {meta.takenBy && <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>{meta.takenBy}</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {hasMeta && (
                      <button onClick={() => setExpanded(true)} aria-label="Info" style={BTN_STYLE}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" /><path d="M12 16v-4M12 8h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                      </button>
                    )}
                    <button onClick={() => nav(-1)} aria-label="Previous" style={BTN_STYLE}><Chevron dir="l" /></button>
                    <button onClick={() => nav(1)} aria-label="Next" style={BTN_STYLE}><Chevron dir="r" /></button>
                  </div>
                </div>
              ) : (
                <div style={{ padding: isShort ? '16px 16px 12px' : 20, color: 'white' }}>
                  {isShort && expanded && (
                    <button onClick={() => setExpanded(false)} aria-label="Collapse" style={{ ...BTN_STYLE, justifyContent: 'center', width: '100%', padding: '4px 0 12px', color: 'rgba(255,255,255,0.4)' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  )}
                  {hasMeta ? (
                    <>
                      <MetaField label="Photographer" value={meta.takenBy} mb={10} fs={13} />
                      <MetaField label="Location" value={meta.location} mb={10} fs={13} />
                      <MetaField label="Date" value={meta.date} mb={0} fs={13} />
                    </>
                  ) : (
                    <MetaField label="Image" value={counter} mb={12} fs={13} />
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{counter}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button onClick={() => nav(-1)} aria-label="Previous" style={BTN_STYLE}><Chevron dir="l" size={22} /></button>
                      <button onClick={() => nav(1)} aria-label="Next" style={BTN_STYLE}><Chevron dir="r" size={22} /></button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {showUI && !isMobile && (
            <div style={{ position: 'fixed', bottom: 0, left: 0, right: 320, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 32, padding: 24, zIndex: 10002 }}>
              <button onClick={() => nav(-1)} aria-label="Previous" style={BTN_STYLE}><Chevron dir="l" /><span style={{ fontSize: 12 }}>Previous</span></button>
              <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.2)' }} />
              <button onClick={() => nav(1)} aria-label="Next" style={BTN_STYLE}><span style={{ fontSize: 12 }}>Next</span><Chevron dir="r" /></button>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
};

export default GalleryCarousel;
