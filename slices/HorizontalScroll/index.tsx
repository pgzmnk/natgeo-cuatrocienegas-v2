'use client';

import { FC, useRef, useCallback, useState, useEffect } from 'react';
import { Content, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { PrismicNextImage } from '@prismicio/next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import RichText from '@/components/RichText';
import TransitionLink from '@/animations/TransitionLink';
import { getLocalizedSection } from '@/utils/documentType';
import { SimpleLocale } from '@/i18n';
import { useLocale } from '@/utils/clientLocaleUtils';
import { useSearchParams } from 'next/navigation';
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';
import SharePopup from '@/components/SharePopup';
import type { FontFamily, TextAlignment } from '@/config/typography';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export type HorizontalScrollProps = SliceComponentProps<Content.HorizontalScrollSlice>;

type TimelineItem = Content.HorizontalScrollSliceDefaultPrimaryTimelineItem;

/** Documents created before the `subtitle` rename may still return rich text under `year_subtitle`. */
type TimelineItemWithLegacy = TimelineItem & { year_subtitle?: TimelineItem['subtitle'] };

function timelineSubtitleRichText(item: TimelineItemWithLegacy): TimelineItem['subtitle'] {
  if (isFilled.richText(item.subtitle)) return item.subtitle;
  if (item.year_subtitle && isFilled.richText(item.year_subtitle)) return item.year_subtitle;
  return item.subtitle;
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

/** Prismic select value → key in {@link FONTS} (handles legacy API ids after field renames). */
function prismicFontFamilyKey(value: string | null | undefined, fallback: FontFamily): FontFamily {
  if (value != null && value in FONTS) return value as FontFamily;
  return fallback;
}

type HorizontalScrollPrimary = Content.HorizontalScrollSliceDefaultPrimary;
type PrimaryWithLegacySubtitleFields = HorizontalScrollPrimary & {
  year_subtitle_font_family?: HorizontalScrollPrimary['subtitle_font_family'];
  year_subtitle_font_weight?: HorizontalScrollPrimary['subtitle_font_weight'];
  year_subtitle_alignment?: HorizontalScrollPrimary['subtitle_alignment'];
};

const FADE_DURATION = 0.4;
const CARD_WIDTH_MOBILE = 340;
const CARD_WIDTH_DESKTOP = 480;
const CARD_GAP_DESKTOP = 28;
const PEEK_AMOUNT = 50;
const CARD_ASPECT_RATIO = 9 / 16;

/** Default card copy colors when not set via Prismic (HorizontalScroll has no slice-level color fields yet). */
const DEFAULT_SUBTITLE_TEXT_COLOR = '#FFE8E8';
const DEFAULT_DESCRIPTION_TEXT_COLOR = 'rgba(255, 232, 232, 0.78)';

const ShareIcon: FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

function parseCardParamToIndex(cardParam: string | null): number | null {
  if (cardParam === null) return null;
  const n = parseInt(cardParam, 10);
  if (Number.isNaN(n)) return null;
  // We treat URL `card` as 1-based (card=1 => first card). For backwards
  // compatibility, allow card=0 to mean the first card.
  return n <= 0 ? 0 : n - 1;
}

const ARROW_LABELS = {
  en: { prev: 'Previous story', next: 'Next story' },
  es: { prev: 'Historia anterior', next: 'Historia siguiente' },
} as const;

const HorizontalScroll: FC<HorizontalScrollProps> = ({ slice }) => {
  const { locale } = useLocale();
  // useLocale() widens its return to `string`, so narrow here rather than
  // change a shared util in this PR.
  const arrowLabels = ARROW_LABELS[locale as SimpleLocale] ?? ARROW_LABELS.en;
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);
  const overlayRef = useRef<HTMLDivElement>(null);

  const [shareOpen, setShareOpen] = useState<{ url: string; title: string; image?: string } | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  const searchParams = useSearchParams();

  const timeline = slice.primary.timeline;
  const count = timeline?.length ?? 0;

  const p = slice.primary as PrimaryWithLegacySubtitleFields;
  const subtitleFontKey = prismicFontFamilyKey(
    p.subtitle_font_family ?? p.year_subtitle_font_family,
    'bamba'
  );
  const subWeight = WEIGHTS[p.subtitle_font_weight ?? p.year_subtitle_font_weight ?? 'medium'] ?? 'font-medium';
  const descFontKey = prismicFontFamilyKey(p.description_font_family, 'inter');
  const descWeight = WEIGHTS[p.description_font_weight ?? 'normal'] ?? 'font-normal';
  const subtitleTextAlign = (p.subtitle_alignment ?? p.year_subtitle_alignment ?? 'center') as TextAlignment;
  const descriptionTextAlign = (p.description_alignment ?? 'center') as TextAlignment;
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
  }, []);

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
    setActiveIdx(i);
  }, [count]);

  const goTo = useCallback((idx: number, animate = true, done?: () => void, mobile = false) => {
    const i = Math.max(0, Math.min(count - 1, idx));
    updateCards(i, animate, mobile);
    animate ? setTimeout(() => done?.(), 500) : done?.();
  }, [count, updateCards]);

  const syncUrlForIndex = useCallback((idx: number) => {
    if (typeof window === 'undefined') return;

    const current = new URL(window.location.href);
    const currentSection = current.searchParams.get('section');
    const hasCardParam = current.searchParams.has('card');

    // Only keep syncing the URL when we are in an explicit
    // horizontal_scroll deep-link (section + card present).
    if (currentSection !== 'horizontal_scroll' || !hasCardParam) return;

    const i = Math.max(0, Math.min(count - 1, idx));
    current.searchParams.set('section', 'horizontal_scroll');
    current.searchParams.set('card', String(i + 1)); // 1-based in URL
    window.history.replaceState({}, '', current.toString());
  }, [count]);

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
      // Keep URL in sync when navigating via pinned scroll (wheel/swipe).
      goTo(idx, true, () => { }, isMobile);
      setCurrentIndex(idx);
      syncUrlForIndex(idx);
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
    syncUrlForIndex(idx);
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
    const idx = parseCardParamToIndex(searchParams.get('card'));
    if (idx === null) return;
    if (idx < 0 || idx >= count) return;
    // Delay to let GSAP initial layout settle
    const id = setTimeout(() => {
      goTo(idx, false, undefined, isMobile);
      setCurrentIndex(idx);
      // Normalize URL to our 1-based convention.
      syncUrlForIndex(idx);
    }, 700);
    return () => clearTimeout(id);
  }, [ready, count, searchParams, goTo, isMobile, setCurrentIndex, syncUrlForIndex]);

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
      {/* overflow-clip, not overflow-hidden: `hidden` made this a scroll container
          with 3147px of hidden horizontal range at 393px, so focusing any
          off-screen card control (Tab, or any assistive-tech focus move) set
          scrollLeft 0 -> 414 and shifted the whole track 414px left with no way
          to get it back — wheel and scroll-away-and-return both left it there.
          `clip` clips identically but creates no scroll container, so there is
          no scrollLeft for focus to move. The 20 line-mask-* elements on this
          same page already use overflow: clip and are provably immune. */}
      <div ref={innerRef} className="relative w-full overflow-clip" style={{ height: '100dvh' }}>
        <div ref={overlayRef} className="absolute inset-0 bg-black z-50 pointer-events-none" />

        <div className="absolute inset-0 flex items-center justify-center pt-[96px] sm:pt-[112px] pb-10">
          <div className="relative" style={{ width: cardWidth, aspectRatio: CARD_ASPECT_RATIO, maxHeight: 'calc(100dvh - 160px)' }}>
            {timeline.map((item, i) => {
              const href = getArticleHref(item);
              const isActive = i === activeIdx;
              const imageFit = item.image_fit === 'contain' ? 'object-contain' : 'object-cover';

              return (
                <div key={i} ref={el => { cardsRef.current[i] = el; }} className="absolute top-0 left-0 w-full h-full" style={{ opacity: 0 }}>
                  <div className={`bg-[#1a1a1a] rounded-2xl overflow-hidden w-full h-full flex flex-col ${!isActive ? 'cursor-pointer' : ''}`} onClick={!isActive ? () => onCardClick(i) : undefined}>
                    <div className="relative w-full flex-1 min-h-0 bg-black/30">
                      {item.image?.url && <PrismicNextImage field={item.image} fill className={imageFit} sizes={`${cardWidth}px`} priority={i <= 2} fallbackAlt="" />}
                      {item.year ? (
                        <div className="absolute top-3 right-3 z-10">
                          <div className="px-3 py-2 rounded-xl bg-black/55 border border-white/15 backdrop-blur-sm">
                            <div className="font-bamba-bold text-white text-lg sm:text-xl leading-[0.95] text-right whitespace-nowrap">
                              {item.year}
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                    <div className="p-4 flex-shrink-0">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className={`min-w-0 flex-1 ${subWeight} text-xs sm:text-sm line-clamp-2`}>
                          <RichText
                            field={timelineSubtitleRichText(item)}
                            config={{
                              textColor: DEFAULT_SUBTITLE_TEXT_COLOR,
                              textAlign: subtitleTextAlign,
                              animated: false,
                              maxWidth: '100%',
                              bodyFont: subtitleFontKey,
                              headingFont: subtitleFontKey,
                            }}
                          />
                        </div>
                        <button
                          onClick={e => {
                            e.preventDefault();
                            e.stopPropagation();
                            const u = new URL(window.location.href);
                            u.searchParams.set('section', 'horizontal_scroll');
                            u.searchParams.set('card', String(i + 1)); // 1-based in URL
                            setShareOpen({ url: u.toString(), title: item.year || 'Cuatro Ciénegas', image: item.image?.url ?? undefined });
                          }}
                          className="relative w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all flex-shrink-0 cursor-pointer touch-manipulation after:absolute after:content-[''] after:-inset-1.5 after:rounded-full"
                          aria-label="Share"
                        >
                          <ShareIcon />
                        </button>
                      </div>
                      <div className={`${descWeight} text-xs sm:text-sm leading-relaxed mb-3`}>
                        <RichText
                          field={item.description}
                          config={{
                            textColor: DEFAULT_DESCRIPTION_TEXT_COLOR,
                            textAlign: descriptionTextAlign,
                            animated: false,
                            maxWidth: '100%',
                            bodyFont: descFontKey,
                            headingFont: descFontKey,
                          }}
                        />
                      </div>
                      {href ? (
                        <div className="pt-3 border-t border-white/10">
                          <TransitionLink href={href} className="font-poppins text-[var(--color-pink)] text-sm font-medium hover:underline">Read more →</TransitionLink>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {activeIdx > 0 && (
          <button onClick={() => onCardClick(activeIdx - 1)} aria-label={arrowLabels.prev} className="absolute left-16 sm:left-20 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all hover:scale-110">
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
        )}
        {activeIdx < count - 1 && (
          <button onClick={() => onCardClick(activeIdx + 1)} aria-label={arrowLabels.next} className="absolute right-16 sm:right-20 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all hover:scale-110">
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        )}
      </div>

      {shareOpen && <SharePopup url={shareOpen.url} title={shareOpen.title} image={shareOpen.image} onClose={() => setShareOpen(null)} />}
    </section>
  );
};

export default HorizontalScroll;
