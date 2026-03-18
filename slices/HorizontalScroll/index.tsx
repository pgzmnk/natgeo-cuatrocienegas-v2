'use client';

import { FC, useRef, useCallback, useState, useEffect, ReactNode } from 'react';
import { Content, ImageField, RichTextField, LinkField, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { PrismicNextImage } from '@prismicio/next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import RichText from '@/components/RichText';
import TransitionLink from '@/animations/TransitionLink';
import { getLocalizedSection } from '@/utils/documentType';
import { SimpleLocale } from '@/i18n';
import { useSearchParams } from 'next/navigation';
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export type HorizontalScrollProps = SliceComponentProps<Content.HorizontalScrollSlice>;

interface TimelineItem {
  article?: LinkField;
  section_id?: string;
  year: string;
  year_subtitle: RichTextField;
  year_subtitle_font_family?: string;
  year_subtitle_font_weight?: string;
  description: RichTextField;
  description_font_family?: string;
  description_font_weight?: string;
  image: ImageField;
  image_fit?: 'cover' | 'contain';
}

interface SharePopupProps {
  onClose: () => void;
  url: string;
  title: string;
  image?: string;
}

const FONTS: Record<string, string> = {
  switzer: 'font-switzer',
  bamba: 'font-bamba-bold',
  averia: 'font-averia-serif-libre',
  inter: 'font-inter',
};

const WEIGHTS: Record<string, string> = {
  normal: 'font-normal',
  bold: 'font-bold',
  light: 'font-light',
  medium: 'font-medium',
};

const FADE_DURATION = 0.4;
const CARD_WIDTH_MOBILE = 300;
const CARD_WIDTH_DESKTOP = 420;
const CARD_GAP_DESKTOP = 28;
const PEEK_AMOUNT = 50;
const CARD_ASPECT_RATIO = 9 / 16;
const YEAR_WIDTH = 180;
const YEAR_GAP = 24;

const SOCIAL_ICONS: Record<string, ReactNode> = {
  Facebook: <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />,
  X: <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />,
  LinkedIn: <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.064 2.064 0 110-4.128 2.064 2.064 0 010 4.128zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />,
  WhatsApp: <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />,
};

const SOCIALS = [
  { name: 'Facebook', color: '#1877F2' },
  { name: 'X', color: '#000' },
  { name: 'LinkedIn', color: '#0A66C2' },
  { name: 'WhatsApp', color: '#25D366' },
];

const ShareIcon: FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

const SharePopup: FC<SharePopupProps> = ({ onClose, url, title, image }) => {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  useEffect(() => {
    const block = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('wheel', block, { passive: false, capture: true });
    window.addEventListener('touchmove', block, { passive: false, capture: true });
    return () => {
      window.removeEventListener('wheel', block, { capture: true });
      window.removeEventListener('touchmove', block, { capture: true });
    };
  }, []);

  const copyLink = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getShareUrl = (name: string) => {
    switch (name) {
      case 'Facebook': return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
      case 'X': return `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`;
      case 'LinkedIn': return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
      case 'WhatsApp': return `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`;
      default: return '#';
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
      <div className="relative bg-[#1c1c1c] rounded-2xl p-5 sm:p-6 w-full max-w-[320px] sm:max-w-[360px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors z-10">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {image ? (
          <div className="flex gap-3 sm:gap-4 mb-5 sm:mb-6 items-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden flex-shrink-0 bg-white/10">
              <img src={image} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0 pr-6">
              <p className="text-white font-medium text-sm sm:text-base truncate">{title}</p>
              <p className="text-white/40 text-xs mt-0.5">Cuatro Ciénegas</p>
            </div>
          </div>
        ) : (
          <h3 className="text-white font-medium text-base sm:text-lg mb-5 sm:mb-6 pr-8">Share</h3>
        )}

        <div className="flex justify-center gap-3 sm:gap-4 mb-5 sm:mb-6">
          {SOCIALS.map(s => (
            <a key={s.name} href={getShareUrl(s.name)} target="_blank" rel="noopener noreferrer" title={s.name} className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white transition-transform hover:scale-110" style={{ backgroundColor: s.color }}>
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">{SOCIAL_ICONS[s.name]}</svg>
            </a>
          ))}
        </div>

        <div className="flex gap-2">
          <div className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 bg-white/5 rounded-xl border border-white/10">
            <p className="text-white/50 text-xs sm:text-sm truncate">{url}</p>
          </div>
          <button onClick={copyLink} className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors flex-shrink-0 ${copied ? 'bg-green-500 text-white' : 'bg-[#FFCE00] text-black hover:bg-[#FFD93D]'}`}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
};

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);
  const yearsRef = useRef<(HTMLDivElement | null)[]>([]);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [shareOpen, setShareOpen] = useState<{ url: string; title: string; image?: string } | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  const searchParams = useSearchParams();

  const timeline = slice.primary.timeline as TimelineItem[] | undefined;
  const count = timeline?.length ?? 0;
  const ready = useHydrationReady(count > 0);
  const cardWidth = isMobile ? CARD_WIDTH_MOBILE : CARD_WIDTH_DESKTOP;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    document.body.style.overflow = shareOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [shareOpen]);

  const killAllTweens = useCallback(() => {
    gsap.killTweensOf(overlayRef.current);
    cardsRef.current.forEach(card => card && gsap.killTweensOf(card));
    yearsRef.current.forEach(year => year && gsap.killTweensOf(year));
  }, []);

  const updateYears = useCallback((idx: number, animate = true) => {
    const i = Math.max(0, Math.min(count - 1, idx));
    const elements = yearsRef.current;

    // Compute cumulative positions based on actual rendered widths
    const positions = new Map<number, number>();
    positions.set(i, 0);

    // Forward (j > i): accumulate from right edge of active
    let rightEdge = (elements[i]?.offsetWidth ?? 200) / 2;
    for (let j = i + 1; j < count; j++) {
      const w = elements[j]?.offsetWidth ?? 200;
      positions.set(j, rightEdge + YEAR_GAP + w / 2);
      rightEdge += YEAR_GAP + w;
    }

    // Backward (j < i): accumulate from left edge of active
    let leftEdge = (elements[i]?.offsetWidth ?? 200) / 2;
    for (let j = i - 1; j >= 0; j--) {
      const w = elements[j]?.offsetWidth ?? 200;
      positions.set(j, -(leftEdge + YEAR_GAP + w / 2));
      leftEdge += YEAR_GAP + w;
    }

    yearsRef.current.forEach((year, j) => {
      if (!year) return;
      const offset = j - i;
      const dist = Math.abs(offset);
      const isActive = offset === 0;
      const x = positions.get(j) ?? 0;
      const scale = isActive ? 1.15 : dist === 1 ? 0.85 : dist === 2 ? 0.7 : 0.55;
      const opacity = isActive ? 1 : dist === 1 ? 0.5 : dist === 2 ? 0.25 : 0.1;

      if (animate) {
        gsap.to(year, { x, scale, opacity, duration: 0.5, ease: 'power2.out', overwrite: true });
      } else {
        gsap.killTweensOf(year);
        gsap.set(year, { x, scale, opacity });
      }
    });
  }, [count]);

  const updateCards = useCallback((idx: number, animate = true, mobile = false) => {
    const i = Math.max(0, Math.min(count - 1, idx));
    const cw = mobile ? CARD_WIDTH_MOBILE : CARD_WIDTH_DESKTOP;

    cardsRef.current.forEach((card, j) => {
      if (!card) return;
      const offset = j - i;
      const isActive = offset === 0;
      const isAdjacent = Math.abs(offset) === 1;
      const isVisible = Math.abs(offset) <= 1;

      let x: number, scale: number, opacity: number;
      if (mobile) {
        x = offset * (cw - PEEK_AMOUNT);
        scale = isActive ? 1 : 0.9;
        opacity = isActive ? 1 : isAdjacent ? 0.4 : 0;
      } else {
        x = offset * (cw + CARD_GAP_DESKTOP);
        scale = isActive ? 1 : 0.85;
        opacity = isActive ? 1 : isAdjacent ? 0.5 : 0;
      }

      if (animate) {
        gsap.to(card, { x, scale, opacity, duration: 0.5, ease: 'power2.out', overwrite: true });
      } else {
        gsap.killTweensOf(card);
        gsap.set(card, { x, scale, opacity });
      }

      card.style.zIndex = String(isActive ? 10 : isAdjacent ? 5 : 0);
      card.style.pointerEvents = isVisible ? 'auto' : 'none';
    });

    updateYears(i, animate);
    setActiveIdx(i);
  }, [count, updateYears]);

  const goTo = useCallback((idx: number, animate = true, done?: () => void, mobile = false) => {
    const i = Math.max(0, Math.min(count - 1, idx));
    updateCards(i, animate, mobile);
    animate ? setTimeout(() => done?.(), 500) : done?.();
  }, [count, updateCards]);

  const fadeIn = useCallback((from: 'top' | 'bottom') => {
    killAllTweens();
    goTo(from === 'top' ? 0 : count - 1, false, undefined, isMobile);
  }, [count, goTo, isMobile, killAllTweens]);

  const fadeOut = useCallback((_: 'forward' | 'backward', __: number, done: () => void) => {
    killAllTweens();
    done();
  }, [killAllTweens]);

  const { currentIndex, setCurrentIndex } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems: count,
    onNavigate: (idx) => {
      goTo(idx, true, () => { }, isMobile);
      setCurrentIndex(idx);
    },
    onFadeIn: fadeIn,
    onFadeOut: fadeOut,
    enabled: ready && count > 0,
    swipeDirection: 'both',
  });

  const onCardClick = (idx: number) => {
    if (currentIndex.current === idx) return;
    goTo(idx, true, () => { }, isMobile);
    setCurrentIndex(idx);
  };

  useGSAP(() => {
    if (!ready || !count) return;
    gsap.set(overlayRef.current, { opacity: 0 });
    updateCards(0, false, isMobile);
    ScrollTrigger.refresh();
  }, { scope: containerRef, dependencies: [ready, count, isMobile] });

  // Jump to a specific card when loaded via ?slice=horizontal_scroll&card=N
  useEffect(() => {
    if (!ready || !count) return;
    if (searchParams.get('section') !== 'horizontal_scroll') return;
    const cardParam = searchParams.get('card');
    if (cardParam === null) return;
    const idx = parseInt(cardParam, 10);
    if (isNaN(idx) || idx < 0 || idx >= count) return;
    // Delay to let GSAP initial layout settle
    const id = setTimeout(() => {
      goTo(idx, false, undefined, isMobile);
      setCurrentIndex(idx);
    }, 700);
    return () => clearTimeout(id);
  }, [ready, count, searchParams, goTo, isMobile, setCurrentIndex]);

  const getArticleHref = (item: TimelineItem): string | null => {
    if (!isFilled.link(item.article) || !item.article) return null;
    const hash = item.section_id ? `#${item.section_id}` : '';
    if ('uid' in item.article && item.article.uid && 'lang' in item.article) {
      const locale = (item.article.lang as string).split('-')[0] as SimpleLocale;
      return `/${locale}/${getLocalizedSection('articles', locale)}/${item.article.uid}${hash}`;
    }
    if ('url' in item.article) return `${item.article.url as string}${hash}`;
    return null;
  };

  if (!timeline?.length) return null;

  return (
    <section ref={containerRef} className="relative w-full bg-black" data-slice-type={slice.slice_type} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} style={{ height: '200vh', isolation: 'isolate' }}>
      <div ref={innerRef} className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
        <div ref={overlayRef} className="absolute inset-0 bg-black z-50 pointer-events-none" />

        <div className="absolute top-6 sm:top-10 left-0 right-0 z-30 overflow-hidden">
          <div className="relative w-full flex items-center justify-center h-14">
            {timeline.map((item, i) => (
              <div key={i} ref={el => { yearsRef.current[i] = el; }} onClick={() => onCardClick(i)} className="absolute cursor-pointer select-none origin-center hover:opacity-80" style={{ opacity: 0, left: '50%', transform: 'translateX(-50%)' }}>
                <span className={`block font-bamba-bold whitespace-nowrap text-center text-3xl sm:text-4xl transition-colors duration-300 ${i === activeIdx ? 'text-[var(--color-pink)]' : 'text-white'}`}>{item.year}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 flex gap-2">
          {timeline.map((_, i) => (
            <button key={i} onClick={() => onCardClick(i)} className={`h-2 rounded-full transition-all duration-300 ${i === activeIdx ? 'bg-[var(--color-pink)] w-6' : 'bg-white/30 hover:bg-white/50 w-2'}`} />
          ))}
        </div>

        <div className="absolute inset-0 flex items-start justify-center pt-[136px] sm:pt-[152px] pb-12">
          <div className="relative" style={{ width: cardWidth, aspectRatio: CARD_ASPECT_RATIO, maxHeight: 'calc(100dvh - 200px)' }}>
            {timeline.map((item, i) => {
              const href = getArticleHref(item);
              const isActive = i === activeIdx;
              const subFont = FONTS[item.year_subtitle_font_family ?? ''] ?? 'font-switzer';
              const subWeight = WEIGHTS[item.year_subtitle_font_weight ?? ''] ?? 'font-medium';
              const descFont = FONTS[item.description_font_family ?? ''] ?? 'font-inter';
              const descWeight = WEIGHTS[item.description_font_weight ?? ''] ?? 'font-normal';
              const imageFit = item.image_fit === 'contain' ? 'object-contain' : 'object-cover';

              return (
                <div key={i} ref={el => { cardsRef.current[i] = el; }} className="absolute top-0 left-0 w-full h-full" style={{ opacity: 0 }}>
                  <div className={`bg-[#1a1a1a] rounded-2xl overflow-hidden w-full h-full flex flex-col ${!isActive ? 'cursor-pointer' : ''}`} onClick={!isActive ? () => onCardClick(i) : undefined}>
                    <div className="relative w-full flex-1 min-h-0 bg-black/30">
                      {item.image?.url && <PrismicNextImage field={item.image} fill className={imageFit} sizes={`${cardWidth}px`} priority={i <= 2} fallbackAlt="" />}
                    </div>
                    <div className="p-4 flex-shrink-0">
                      <div className={`mb-1 ${subFont} ${subWeight} text-xs sm:text-sm line-clamp-1`}>
                        <RichText field={item.year_subtitle} config={{ textColor: '#ffffff', textAlign: 'text-left', animated: false, maxWidth: '100%' }} />
                      </div>
                      <div className={`${descFont} ${descWeight} text-xs sm:text-sm leading-relaxed mb-3`}>
                        <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.7)', textAlign: 'text-left', animated: false, maxWidth: '100%' }} />
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-white/10">
                        {href ? <TransitionLink href={href} className="font-poppins text-[var(--color-pink)] text-sm font-medium hover:underline">Read more →</TransitionLink> : <span />}
                        <button onClick={e => { e.preventDefault(); e.stopPropagation(); const u = new URL(window.location.href); u.searchParams.set('section', 'horizontal_scroll'); u.searchParams.set('card', String(i)); setShareOpen({ url: u.toString(), title: item.year || 'Cuatro Ciénegas', image: item.image?.url ?? undefined }); }} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all" aria-label="Share">
                          <ShareIcon />
                        </button>
                      </div>
                      {/* Description */}
                      <div className={`${descFont} ${descWeight} text-xs sm:text-sm leading-relaxed`}>
                        <RichText field={item.description} config={{ textColor: 'rgba(255,255,255,0.7)', textAlign: 'text-left', animated: false, maxWidth: '100%' }} />
                      </div>
                      {/* Read more — no border line, just simple margin */}
                      {href && (
                        <div className="mt-2">
                          <TransitionLink href={href} className="font-poppins text-[var(--color-pink)] text-sm font-medium hover:underline">Read more →</TransitionLink>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {activeIdx > 0 && (
          <button onClick={() => onCardClick(activeIdx - 1)} className="absolute left-16 sm:left-20 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all hover:scale-110">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
        )}
        {activeIdx < count - 1 && (
          <button onClick={() => onCardClick(activeIdx + 1)} className="absolute right-16 sm:right-20 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all hover:scale-110">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        )}
      </div>

      {shareOpen && <SharePopup url={shareOpen.url} title={shareOpen.title} image={shareOpen.image} onClose={() => setShareOpen(null)} />}
    </section>
  );
};

export default HorizontalScroll;
