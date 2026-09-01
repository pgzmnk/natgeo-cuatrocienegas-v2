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

// Fallbacks for slices whose nav_title an editor has not filled in. Without an
// entry here sliceLabel() de-snake-cases the schema name, so the rail read
// "Before After" and "Footer Map" — raw field names, in English, on both
// locales. Mitigation, not a fix: the real repair is authoring nav_title.
const LABEL_MAP: Record<string, string> = {
  sequence: 'Intro',
  map_overview: 'Map',
  horizontal_scroll: 'Timeline',
  block_sequence: 'Story',
  before_after: 'Then & Now',
  footer_map: 'Explore the Map',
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

// One indicator for both rails: the authored nav_icon when an editor has supplied
// one, otherwise the diamond. The mobile rail used to draw a plain dot and never
// read iconUrl at all, so an authored icon appeared on desktop and silently
// vanished on a phone. No document currently sets the field — 0 of 8 sections on
// /en and /es — which is exactly why it was easy to miss.
//
// The contrast treatment is the one the mobile dots were given and the desktop
// diamond never was. Measured as sRGB relative luminance over the composited
// stack (scrim over the slice, mark over the scrim), against the 3:1 floor WCAG
// 1.4.11 sets for non-text:
//
//                        over white   over mid-grey   over black
//   before  inactive       1.19:1        2.07:1          3.01:1
//   before  active         1.45:1        3.69:1         12.63:1
//   after   inactive       3.47:1        7.25:1         11.45:1
//   after   active         3.24:1
//
// Neither half is sufficient alone: scrim /20 -> /55 on its own leaves the
// inactive mark at 1.91:1, and fill 0.35 -> 0.75 on its own leaves it at 1.44:1.
// It takes the scrim, the fill and an opaque stroke together.
//
// viewBox is "-1 -1 14 14" rather than "0 0 12 12" so the stroke is not clipped
// at the four vertices, where the diamond meets the box exactly.
function RailIndicator({
  active,
  iconUrl,
  size,
}: {
  active: boolean;
  iconUrl: string | null;
  size: number;
}) {
  if (iconUrl) {
    return (
      <img
        src={iconUrl}
        alt=""
        className={`object-contain pointer-events-none transition-opacity duration-300 motion-reduce:transition-none ${active ? 'opacity-100' : 'opacity-75'}`}
        style={{ width: size, height: size, filter: 'drop-shadow(0 0 1px rgba(0,0,0,0.9))' }}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="-1 -1 14 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block pointer-events-none"
      aria-hidden
    >
      <path
        d="M6 0L12 6L6 12L0 6Z"
        fill={active ? '#ffffff' : 'rgba(255,255,255,0.75)'}
        stroke="rgba(0,0,0,0.7)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        className="transition-all duration-300 motion-reduce:transition-none"
      />
    </svg>
  );
}

interface RailItemProps {
  section: Section;
  isActive: boolean;
  labelShown: boolean;
  /** Which edge the rail hugs. Decides which side the label unfurls towards. */
  side: 'left' | 'right';
  /** Row height, the one genuinely per-rail dimension: 44px for a thumb, 28px for a pointer. */
  rowClass: string;
  /** Whether this row accepts input. The mobile rail withholds it while fading. */
  live: boolean;
  onActivate: (section: Section, e: React.MouseEvent<HTMLButtonElement>) => void;
}

// The single row shared by both rails. Everything that used to differ between
// them for no reason — label type, corner radius, transition, focus ring,
// indicator, aria — now differs in exactly one place or not at all.
function RailItem({ section, isActive, labelShown, side, rowClass, live, onActivate }: RailItemProps) {
  const { label, iconUrl } = section;
  const onLeft = side === 'left';
  return (
    <button
      onClick={(e) => onActivate(section, e)}
      aria-label={label}
      aria-current={isActive ? 'true' : undefined}
      className={`
        group relative w-8 ${rowClass}
        flex items-center justify-center cursor-pointer
        transition-all duration-300 motion-reduce:transition-none
        focus-visible:outline-none focus-visible:ring-2
        focus-visible:ring-[var(--color-pink)] focus-visible:ring-inset
        ${live ? 'pointer-events-auto' : 'pointer-events-none'}
      `}
      style={{ touchAction: 'manipulation' }}
    >
      {/* aria-hidden: the button already carries this string as its accessible
          name, and opacity-0 does not remove a node from the accessibility tree. */}
      <span
        aria-hidden
        className={`
          absolute ${onLeft ? 'left-full ml-2' : 'right-full mr-2'}
          px-2.5 py-1 rounded-md
          bg-black/80 backdrop-blur-sm
          font-bamba-bold text-xs leading-none tracking-wide
          text-[var(--color-pink)] whitespace-nowrap pointer-events-none
          transition-all duration-200 motion-reduce:transition-none
          ${labelShown
            ? 'opacity-100 translate-x-0'
            : `opacity-0 ${onLeft ? '-translate-x-2' : 'translate-x-2'} group-hover:opacity-100 group-hover:translate-x-0`}
        `}
      >
        {label}
      </span>
      {/* Active is carried by size and fill, the model the mobile rail already
          used (its dot went 6px -> 10px). The desktop rail additionally had a
          `bg-white/20 scale-110` plate behind the mark; that is gone, because a
          20%-white plate under a now-brighter diamond lowers the diamond's own
          contrast against its immediate background — the exact thing this change
          set out to fix. 8 -> 12px is a 50% jump, wider than the 4px the two
          rails used to disagree about. */}
      <RailIndicator active={isActive} iconUrl={iconUrl} size={isActive ? 12 : 8} />
    </button>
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
      {/* ── Mobile rail — right edge ─────────────────────────────────────────
          Right rather than the desktop rail's left: on a phone this is the
          thumb side, and the left edge is where iOS's back-swipe lives.

          WIDTH IS 32px, NOT 44px, and that is deliberate. The page gutter is
          2rem, so every centred CTA ends exactly 32px from the edge — "Unfurl
          map" spans x 32-361 at 393px. A 44px rail flush right overlapped it by
          16px at every portrait width, and a tap 6px inside the CTA fired a rail
          stop instead: scrollY 4560 -> 14588. A 32px rail abuts that gutter
          exactly and cannot overlap it, at any width, by construction. Rows stay
          44px tall, so each target is 32x44 — past the 24x24 AA floor, short of
          the 44x44 the rest of the app uses, which is the trade that keeps the
          primary CTA reachable.

          The <nav> spans the full height but is pointer-events:none; only the
          rows are ever live. Centring happens inside a band padded clear of the
          fixed chrome, so the rail cannot slide underneath it. Under 500px of
          height the rows compress to 32px so all eight still fit. */}
      <nav
        aria-label="Section navigation"
        className="md:hidden fixed right-0 top-0 bottom-0 z-50 flex flex-col justify-center items-end pointer-events-none pt-[104px] pb-2"
      >
        <div
          className={`
            flex flex-col items-center w-8 rounded-l-lg
            bg-black/55 backdrop-blur-sm
            transition-opacity duration-300 motion-reduce:transition-none
            has-[:focus-visible]:opacity-100
            ${revealed ? 'opacity-100' : 'opacity-0'}
          `}
        >
          {sections.map((section) => (
            <RailItem
              key={section.id}
              section={section}
              side="right"
              rowClass="h-11 [@media(max-height:500px)]:h-8"
              isActive={activeId === section.id}
              labelShown={flashId === section.id}
              live={interactive}
              onActivate={handleClick}
            />
          ))}
        </div>
      </nav>

      {/* ── Desktop rail — left edge ─────────────────────────────────────────
          Same <RailItem> as above; only the edge, the row height and the
          auto-hide differ, because only those three follow from the device.

          The wrapper spans the full height and centres the rail inside it,
          rather than the old `top-1/2 -translate-y-1/2` on the bar itself.
          Those are equivalent when there is no padding — a full-height column
          with justify-center puts a 276px rail at (H-276)/2, which is exactly
          where the translate put it — so the ordinary desktop case is
          pixel-identical. What it buys is the ability to pad clear of the fixed
          chrome when there is not enough height, which the translate could not
          express: a landscape phone is 393px tall and >=768px wide, so it gets
          THIS rail, and the header's 136px bottom edge (top-10 + py-6 + 48px of
          content) covered the first three stops at z-index 9999 against the
          rail's 50. The padding is gated on height so it costs nothing at
          1440x900.

          pointer-events also move here: the <nav> was a 32x276px always-on hit
          sink pinned to the left edge of a page whose centrepiece is a
          draggable map. Now only the rows take input, matching the mobile rail. */}
      <nav
        aria-label="Section navigation"
        className="hidden md:flex fixed left-0 top-0 bottom-0 z-50 flex-col justify-center items-start pointer-events-none [@media(max-height:600px)]:pt-[136px] [@media(max-height:600px)]:pb-2"
      >
        <div className="flex flex-col items-center w-8 rounded-r-lg bg-black/55 backdrop-blur-sm py-3 gap-1 [@media(max-height:560px)]:py-1 [@media(max-height:560px)]:gap-0">
          {sections.map((section) => (
            <RailItem
              key={section.id}
              section={section}
              side="left"
              rowClass="h-7"
              isActive={activeId === section.id}
              labelShown={flashId === section.id}
              live
              onActivate={handleClick}
            />
          ))}
        </div>
      </nav>
    </>
  );
}
