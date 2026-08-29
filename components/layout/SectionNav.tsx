'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { scrollToElement } from '@/utils/scrollTo';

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
        className="transition-colors duration-300"
      />
    </svg>
  );
}

export default function SectionNav() {
  const pathname = usePathname();
  const [sections, setSections] = useState<Section[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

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

      if (bestId) {
        setActiveId(prev => (prev === bestId ? prev : bestId));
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
  }, [isHomePage, sections]);

  // Listen for pinned:wheel events — supplementary awareness
  useEffect(() => {
    if (!isHomePage) return;
    const onPinnedWheel = (_e: Event) => { };
    window.addEventListener('pinned:wheel', onPinnedWheel);
    return () => window.removeEventListener('pinned:wheel', onPinnedWheel);
  }, [isHomePage]);

  // ── Mobile rail: reveal while scrolling, fade out when idle ───────────────
  // The desktop rail can afford to sit there permanently; a phone cannot. The
  // rail fades in the moment the page moves and fades out ~1.2s after it stops,
  // so it is present exactly while the user is travelling and invisible during
  // the full-bleed photography in between.
  const [revealed, setRevealed] = useState(false);
  // Separate from `revealed` so that touching or focusing the rail holds it open
  // regardless of the idle timer — otherwise it can fade out from under a thumb
  // that is still choosing a destination.
  const [held, setHeld] = useState(false);
  const hideTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!isHomePage) return;
    const onScroll = () => {
      setRevealed(true);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => setRevealed(false), 1200);
    };
    // Lenis drives the real document scroll, so window scroll events fire
    // normally and no library hook is needed here.
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    };
  }, [isHomePage]);

  const handleClick = (section: Section) => {
    scrollToElement(section.el);

    // Update ?section=<slug or slice_type> in URL without reload
    const url = new URL(window.location.href);
    const value = section.slug || section.type;
    url.searchParams.set('section', value);
    // clear card param when jumping via section nav
    url.searchParams.delete('card');
    window.history.replaceState(window.history.state, '', url.toString());
  };

  if (!isHomePage || sections.length === 0) return null;

  const railOpen = revealed || held;

  return (
    <>
      {/* ── Mobile rail ──────────────────────────────────────────────────────
          Right edge rather than the desktop rail's left edge: on a phone this
          is the thumb side, and the left edge is where iOS's back-swipe lives.
          Inset from the very edge so a horizontal drag starting on the rail is
          not competing with the system edge gesture.

          Each row is a 44x44 target holding a 6px dot, so the hit area meets the
          44px minimum without the dots themselves becoming heavy. Eight rows is
          352px, vertically centred — clear of the navbar above and of the fixed
          map CTA at the bottom of the first viewport.

          Hidden state is opacity + pointer-events, never `display`, so the nav
          stays in the accessibility tree and keyboard focus can still reach it;
          focus-within brings it back visually and re-enables pointer events. */}
      <nav
        aria-label="Section navigation"
        className={`
          md:hidden fixed right-1 top-1/2 -translate-y-1/2 z-50
          flex flex-col items-end
          transition-opacity duration-300 motion-reduce:transition-none
          focus-within:opacity-100 focus-within:pointer-events-auto
          ${railOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}
        `}
        onTouchStart={() => setHeld(true)}
        onTouchEnd={() => setHeld(false)}
        onTouchCancel={() => setHeld(false)}
      >
        {sections.map((section) => {
          const { id, label } = section;
          const isActive = activeId === id;
          return (
            <button
              key={id}
              onClick={() => handleClick(section)}
              onFocus={() => setHeld(true)}
              onBlur={() => setHeld(false)}
              aria-label={label}
              aria-current={isActive ? 'true' : undefined}
              className="relative h-11 w-11 flex items-center justify-end pr-2 cursor-pointer"
              style={{ touchAction: 'manipulation' }}
            >
              {/* Label for the active section only — sits to the LEFT of the
                  rail and is absolutely positioned, so revealing it never
                  shifts the dots. */}
              <span
                className={`
                  absolute right-full mr-2 px-2.5 py-1 rounded-md
                  bg-black/70 backdrop-blur-sm
                  font-bamba-bold text-[0.6875rem] leading-none tracking-wide
                  text-[var(--color-pink)] whitespace-nowrap pointer-events-none
                  transition-opacity duration-200 motion-reduce:transition-none
                  ${isActive ? 'opacity-100' : 'opacity-0'}
                `}
              >
                {label}
              </span>
              <span
                className={`
                  block rounded-full pointer-events-none
                  transition-all duration-300 motion-reduce:transition-none
                  ${isActive
                    ? 'h-2.5 w-2.5 bg-white shadow-[0_0_0_3px_rgba(0,0,0,0.35)]'
                    : 'h-1.5 w-1.5 bg-white/45 shadow-[0_0_0_2px_rgba(0,0,0,0.3)]'
                  }
                `}
              />
            </button>
          );
        })}
      </nav>

    <nav
      aria-label="Section navigation"
      className="fixed left-0 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col items-center py-3 gap-1 bg-black/20 backdrop-blur-sm rounded-r-md"
      style={{ width: 40 }}
    >
      {sections.map((section, index) => {
        const { id, label, iconUrl } = section;
        const isActive = activeId === id;
        const isIntroNav = index === 0;
        // Intro: tooltip only on hover so the hero stays uncluttered; others: show when active or hover
        const tooltipVisible =
          isIntroNav
            ? 'opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'
            : isActive
              ? 'opacity-100 translate-x-0'
              : 'opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0';
        return (
          <div key={id} className="relative group flex items-center justify-center w-full">
            <span
              className={`
                absolute left-full ml-4
                px-4 py-2
                text-lg font-bamba-bold text-[var(--color-pink)] whitespace-nowrap
                bg-black/80 rounded-lg shadow-lg
                pointer-events-none
                transition-all duration-200
                ${tooltipVisible}
              `}
            >
              {label}
            </span>

            {/* Square button */}
            <button
              onClick={() => handleClick(section)}
              aria-label={label}
              title={isIntroNav ? undefined : label}
              className={`
                w-7 h-7 flex items-center justify-center cursor-pointer
                transition-all duration-300 rounded-sm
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
                  className={`w-4 h-4 object-contain transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-60 group-hover:opacity-80'}`}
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
