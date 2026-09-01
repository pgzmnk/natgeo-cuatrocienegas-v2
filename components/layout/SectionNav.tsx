'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { scrollToElement } from '@/utils/scrollTo';

// How long a section's label stays up after that section becomes the active one.
// The label is an orientation cue, not a permanent chrome element: on a 1440px
// screen the widest of them ("Evidencing Collapse") measured 246px of text and
// put 302px of ink — 21% of the viewport — over the photography for as long as
// the reader stayed in that slice. It now appears on arrival and leaves again.
const LABEL_HOLD_MS = 1200;

const LABEL_MAP: Record<string, string> = {
  sequence: 'Intro',
  map_overview: 'Map',
  horizontal_scroll: 'Timeline',
  block_sequence: 'Story',
};

function sliceLabel(type: string): string {
  return LABEL_MAP[type] ?? type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function slugLabel(slug: string): string {
  return slug.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

interface Section {
  id: string;
  slug: string | null;
  type: string;
  label: string;
  iconUrl: string | null;
  el: Element;
}

function DiamondIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none"
    >
      <path
        d="M6 0L12 6L6 12L0 6Z"
        fill={active ? 'white' : 'rgba(255,255,255,0.35)'}
        className="transition-colors duration-300 motion-reduce:transition-none"
      />
    </svg>
  );
}

export default function SectionNav() {
  const pathname = usePathname();
  const [sections, setSections] = useState<Section[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The label currently being shown. Distinct from activeId: the dot stays lit
  // for the whole slice, the name does not.
  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);
  const lastActiveRef = useRef<string | null>(null);

  const showLabel = useCallback((id: string) => {
    setFlashId(id);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => {
      setFlashId(null);
      flashTimer.current = null;
    }, LABEL_HOLD_MS);
  }, []);

  useEffect(() => () => {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
  }, []);

  const pathSegments = (pathname || '').split('/').filter(Boolean);
  const isHomePage = pathSegments.length === 1;

  // Build sections list from DOM
  useEffect(() => {
    if (!isHomePage) return;

    const els = Array.from(document.querySelectorAll('[data-slice-type]'));
    setSections(els.map((el, i) => {
      const type = el.getAttribute('data-slice-type') ?? `section_${i}`;
      const rawLabel = el.getAttribute('data-nav-title');
      const iconUrl = el.getAttribute('data-nav-icon');
      const slugAttr = el.getAttribute('id')?.trim() || '';
      return {
        id: `${type}-${i}`,
        type,
        slug: slugAttr || null,
        label: (rawLabel && rawLabel.trim().length > 0)
          ? rawLabel
          : (slugAttr ? slugLabel(slugAttr) : sliceLabel(type)),
        iconUrl: (iconUrl && iconUrl.trim().length > 0) ? iconUrl : null,
        el,
      };
    }));
  }, [isHomePage]);

  // IntersectionObserver for active tracking — choose section whose center
  // is closest to the viewport center among visible sections. This avoids
  // pinned sections (Sequence, HorizontalScroll, etc.) "sticking" as active
  // when you scroll back up.
  useEffect(() => {
    if (!isHomePage || sections.length === 0) return;

    const recomputeActive = () => {
      const viewportHeight =
        window.innerHeight || document.documentElement.clientHeight || 0;
      if (!viewportHeight) return;

      let bestId: string | null = null;
      let bestDistance = Infinity;

      sections.forEach(({ id, el }) => {
        const rect = el.getBoundingClientRect();
        const isVisible = rect.bottom > 0 && rect.top < viewportHeight;
        if (!isVisible) return;

        const sectionCenter = rect.top + rect.height / 2;
        const viewportCenter = viewportHeight / 2;
        const distance = Math.abs(sectionCenter - viewportCenter);

        if (distance < bestDistance) {
          bestDistance = distance;
          bestId = id;
        }
      });

      if (bestId && bestId !== lastActiveRef.current) {
        const isFirstSection = sections.length > 0 && sections[0].id === bestId;
        const isInitialResolve = lastActiveRef.current === null;
        lastActiveRef.current = bestId;
        setActiveId(bestId);
        // Flash the name only when the reader arrives somewhere new. Not on the
        // first resolve — that fires on load, before anyone has travelled — and
        // never for the opening slice, whose full-bleed hero is the one place
        // the rail is meant to stay out of the way.
        if (!isInitialResolve && !isFirstSection) showLabel(bestId);
      }
    };

    const observer = new IntersectionObserver(
      () => {
        recomputeActive();
      },
      {
        threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
      },
    );

    sections.forEach(({ el }) => observer.observe(el));

    // Initial computation in case first section is already in view
    recomputeActive();

    return () => observer.disconnect();
  }, [isHomePage, sections, showLabel]);

  // ── Mobile rail: reveal while scrolling, fade out when idle ───────────────
  // The desktop rail can afford to sit there permanently; a phone cannot. The
  // rail fades in the moment the page moves and fades out ~1.2s after it stops,
  // so it is present exactly while the user is travelling and invisible during
  // the full-bleed photography in between.
  const [revealed, setRevealed] = useState(false);
  const hideTimer = useRef<number | null>(null);
  const showTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!isHomePage) return;
    const poke = () => {
      setRevealed(true);
      // Deliberately NOT reset by subsequent pokes: interactivity should begin
      // 300ms after the rail first starts appearing, not 300ms after the reader
      // stops scrolling — otherwise continuous scrolling would keep pushing it
      // back and the rail would never become tappable.
      if (showTimer.current === null) {
        showTimer.current = window.setTimeout(() => {
          setInteractive(true);
          showTimer.current = null;
        }, 300);
      }
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => {
        setRevealed(false);
        setInteractive(false);
        if (showTimer.current !== null) {
          window.clearTimeout(showTimer.current);
          showTimer.current = null;
        }
      }, 1200);
    };
    // Lenis drives the real document scroll, so window scroll events fire
    // normally on ordinary ground. Inside a pinned track they do NOT:
    // usePinnedScroll preventDefaults wheel and touchmove, so a reader moving
    // through BlockSequence or HorizontalScroll — 3,408px, 23% of the page, and
    // where they dwell longest — produced zero scroll events and the rail never
    // appeared. Those slices already broadcast `pinned:wheel`, which had an
    // empty listener sitting here doing nothing; poke off it too.
    window.addEventListener('scroll', poke, { passive: true });
    window.addEventListener('pinned:wheel', poke);
    return () => {
      window.removeEventListener('scroll', poke);
      window.removeEventListener('pinned:wheel', poke);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      if (showTimer.current !== null) window.clearTimeout(showTimer.current);
    };
  }, [isHomePage]);

  // S3: pointer-events must not lead the fade in. Enabling them with `railOpen`
  // made the rail tappable at opacity 0.007 — a tap on an all-but-invisible
  // control jumped the reader 3000 -> 15836. Interactivity now waits out the
  // 300ms fade-in and is dropped the instant the rail starts fading out, so the
  // rail is only ever live while it is actually legible.
  const [interactive, setInteractive] = useState(false);

  const handleClick = (section: Section, e?: React.MouseEvent<HTMLButtonElement>) => {
    // Land 1px inside the track. Resting exactly on a pinned trigger's start
    // while travelling upward fires onEnterBack, which sets the card index to
    // count-1: jumping back to "History" from the footer showed card 12 of 12,
    // then snapped to card 1 on the next wheel. Entering in the direction of
    // travel avoids showing the reader the ending first.
    scrollToElement(section.el, 1);

    // B1: a touch leaves the button focused, and `focus-within` then held the
    // rail open indefinitely — still opacity 1 / pointer-events auto after 15s
    // idle and across further scrolling. That turned the rail into a permanent
    // tap sink over the map: a pan gesture at the footer hit BUTTON[Intro]
    // instead of the canvas and threw the reader from scrollY 14588 to 0.
    e?.currentTarget.blur();

    // Update ?section=<slug or slice_type> in URL without reload
    const url = new URL(window.location.href);
    const value = section.slug || section.type;
    url.searchParams.set('section', value);
    // clear card param when jumping via section nav
    url.searchParams.delete('card');
    window.history.replaceState(window.history.state, '', url.toString());
  };

  if (!isHomePage || sections.length === 0) return null;

  return (
    <>
      {/* ── Mobile rail ──────────────────────────────────────────────────────
          Right edge rather than the desktop rail's left edge: on a phone this
          is the thumb side, and the left edge is where iOS's back-swipe lives.

          WIDTH IS 32px, NOT 44px, and that is deliberate. The page's own gutter
          is 2rem, so every centred CTA ends exactly 32px from the edge — the
          "Unfurl map" button spans x 32-361 in a 393px viewport. A 44px rail
          flush right overlapped it by 16px at every portrait width, and a tap
          6px inside the CTA fired a rail dot instead: scrollY 4560 -> 14588.
          A 32px rail abuts that gutter exactly and cannot overlap it, at any
          width, by construction. Rows stay 44px tall, so each target is 32x44 —
          past the 24x24 AA floor, short of the 44x44 the rest of this app uses,
          which is the trade that keeps the primary CTA reachable.

          The <nav> spans the full height but is pointer-events:none; only the
          eight button boxes are ever live. Centring happens inside a band that
          is padded clear of the navbar, so the rail cannot slide under the fixed
          chrome — in landscape it previously put two stops beneath the banner
          and header, where one of them fired "Go to map" instead of navigating.
          Under 500px of height the rows compress to 32px so all eight still fit
          below the chrome (8 x 32 = 256px inside a ~263px band). */}
      <nav
        aria-label="Section navigation"
        className="md:hidden fixed right-0 top-0 bottom-0 z-50 flex flex-col justify-center items-end pointer-events-none pt-[104px] pb-2"
      >
        <div
          className={`
            flex flex-col items-end rounded-l-lg
            bg-black/55 backdrop-blur-sm
            transition-opacity duration-300 motion-reduce:transition-none
            has-[:focus-visible]:opacity-100
            ${revealed ? 'opacity-100' : 'opacity-0'}
          `}
        >
          {sections.map((section) => {
            const { id, label } = section;
            const isActive = activeId === id;
            return (
              <button
                key={id}
                onClick={(e) => handleClick(section, e)}
                aria-label={label}
                aria-current={isActive ? 'true' : undefined}
                className={`
                  relative h-11 w-8 [@media(max-height:500px)]:h-8
                  flex items-center justify-end pr-2.5 cursor-pointer
                  focus-visible:outline-none focus-visible:ring-2
                  focus-visible:ring-[var(--color-pink)] focus-visible:ring-inset
                  ${interactive ? 'pointer-events-auto' : 'pointer-events-none'}
                `}
                style={{ touchAction: 'manipulation' }}
              >
                {/* The label appears when the reader arrives in a section and
                    leaves again after LABEL_HOLD_MS, same rule as the desktop
                    rail. It used to track `isActive`, and since every scroll
                    event re-pokes the rail open, that meant the name sat over
                    the photography for the whole of a long scroll. Absolutely
                    positioned to the LEFT of the rail so revealing it never
                    shifts the dots.
                    aria-hidden because the button already carries the same text
                    as its accessible name — without this a screen reader reads
                    every label twice. */}
                <span
                  aria-hidden
                  className={`
                    absolute right-full mr-2 px-2.5 py-1 rounded-md
                    bg-black/80 backdrop-blur-sm
                    font-bamba-bold text-[0.6875rem] leading-none tracking-wide
                    text-[var(--color-pink)] whitespace-nowrap pointer-events-none
                    transition-opacity duration-200 motion-reduce:transition-none
                    ${flashId === id ? 'opacity-100' : 'opacity-0'}
                  `}
                >
                  {label}
                </span>
                {/* Dots sat at 1.88:1 over mid-grey and 1.06:1 over light — the
                    only reason they read at all was the sandbox's black render.
                    The scrim above plus an opaque ring give them a floor that
                    does not depend on what the slice behind happens to be.
                    Scrim alpha is 0.55, not 0.35: at 0.35 the inactive dot still
                    came out 2.22:1 over a light backdrop. 0.55 yields 3.78:1
                    there, 6.84:1 over mid-grey and 11:1 over black. */}
                <span
                  className={`
                    block rounded-full pointer-events-none ring-1 ring-black/70
                    transition-all duration-300 motion-reduce:transition-none
                    ${isActive ? 'h-2.5 w-2.5 bg-white' : 'h-1.5 w-1.5 bg-white/75'}
                  `}
                />
              </button>
            );
          })}
        </div>
      </nav>

    {/* Desktop rail. Width 40 -> 32, matching the mobile rail. The 28px buttons
        are unchanged, so the whole saving comes out of dead gutter rather than
        out of the hit area. */}
    <nav
      aria-label="Section navigation"
      className="fixed left-0 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col items-center py-3 gap-1 bg-black/20 backdrop-blur-sm rounded-r-md"
      style={{ width: 32 }}
    >
      {sections.map((section) => {
        const { id, label, iconUrl } = section;
        const isActive = activeId === id;
        // The label appears when the reader arrives in the slice and leaves
        // again after LABEL_HOLD_MS — `flashId`, not `isActive`, which held it
        // up for the entire slice and was the reason the rail read as wide.
        //
        // The `isIntroNav` arm this replaced was dead: its branch was
        // byte-identical to the inactive branch, and showLabel is never called
        // for the first section anyway, so `flashId` can never equal it. The
        // opening slice still gets hover-only labelling — now by construction
        // rather than by a special case.
        return (
          <div key={id} className="relative group flex items-center justify-center w-full">
            {/* aria-hidden: the button below already carries this exact string as
                its accessible name, and `opacity-0` does not remove a node from
                the accessibility tree — so without this a screen reader read
                every section name twice. The mobile rail has carried the same
                attribute, for the same reason, since it was written. */}
            <span
              aria-hidden
              className={`
                absolute left-full ml-2
                px-2.5 py-1
                text-sm font-bamba-bold text-[var(--color-pink)] whitespace-nowrap
                bg-black/80 rounded-md shadow-lg
                pointer-events-none
                transition-all duration-200 motion-reduce:transition-none
                ${flashId === id
                  ? 'opacity-100 translate-x-0'
                  : 'opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'}
              `}
            >
              {label}
            </span>

            {/* Square button. aria-current is new: the visible name is now
                transient, so the rail's only remaining "you are here" is the
                button's own styling. The mobile rail already marked the current
                section programmatically; this one did not. */}
            <button
              onClick={() => handleClick(section)}
              aria-label={label}
              aria-current={isActive ? 'true' : undefined}
              className={`
                w-7 h-7 flex items-center justify-center cursor-pointer
                transition-all duration-300 motion-reduce:transition-none rounded-sm
                focus-visible:outline-none focus-visible:ring-2
                focus-visible:ring-[var(--color-pink)] focus-visible:ring-inset
                ${isActive
                  ? 'bg-white/20 scale-110'
                  : 'bg-transparent hover:bg-white/10'
                }
              `}
            >
              {iconUrl ? (
                <img
                  src={iconUrl}
                  alt=""
                  className={`w-4 h-4 object-contain transition-opacity duration-300 motion-reduce:transition-none ${isActive ? 'opacity-100' : 'opacity-60 group-hover:opacity-80'}`}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              ) : (
                <DiamondIcon active={isActive} />
              )}
            </button>
          </div>
        );
      })}
    </nav>
    </>
  );
}
