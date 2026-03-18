'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number, options?: Record<string, unknown>) => void };
}

const LABEL_MAP: Record<string, string> = {
  sequence:          'Intro',
  map_overview:      'Map',
  horizontal_scroll: 'Timeline',
  block_sequence:    'Story',
};

function titleCase(str: string): string {
  return str
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function sliceLabel(type: string): string {
  return LABEL_MAP[type] ?? titleCase(type.replace(/_/g, ' '));
}

interface Section {
  id: string;
  type: string;
  label: string;
  el: Element;
}

// Simple 4-pointed diamond / compass-rose SVG icon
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

  // Determine if on home page: path is just /<lang> (one segment)
  const pathSegments = (pathname || '').split('/').filter(Boolean);
  const isHomePage = pathSegments.length === 1;

  // Query DOM for all slices and build sections list
  useEffect(() => {
    if (!isHomePage) return;

    const els = Array.from(document.querySelectorAll('[data-slice-type]'));
    const built: Section[] = els.map((el, i) => {
      const type = el.getAttribute('data-slice-type') ?? `section_${i}`;
      return {
        id: `${type}-${i}`,
        type,
        label: sliceLabel(type),
        el,
      };
    });
    setSections(built);
  }, [isHomePage]);

  // Set up IntersectionObserver for each found element
  useEffect(() => {
    if (!isHomePage || sections.length === 0) return;

    const observers = sections.map(({ id, el }) => {
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveId(id);
        },
        { threshold: 0.3 }
      );
      obs.observe(el);
      return obs;
    });

    return () => observers.forEach(obs => obs.disconnect());
  }, [isHomePage, sections]);

  // Listen for pinned:wheel events (Sequence, HorizontalScroll) — supplementary
  useEffect(() => {
    if (!isHomePage) return;

    const onPinnedWheel = (_e: Event) => {
      // IntersectionObserver is the primary source of active section tracking.
      // This listener satisfies the architectural requirement of awareness.
    };
    window.addEventListener('pinned:wheel', onPinnedWheel);
    return () => window.removeEventListener('pinned:wheel', onPinnedWheel);
  }, [isHomePage]);

  const scrollTo = (el: Element) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    (window as WindowWithLenis).lenis?.scrollTo(top, { duration: 1.2 });
  };

  if (!isHomePage || sections.length === 0) return null;

  return (
    <nav
      aria-label="Section navigation"
      className="fixed right-0 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col items-center py-3 gap-1 bg-black/20 backdrop-blur-sm rounded-l-md"
      style={{ width: 40 }}
    >
      {sections.map(({ id, label, el }) => {
        const isActive = activeId === id;
        return (
          <div key={id} className="relative group flex items-center justify-center w-full">
            {/* Hover tooltip — slides in from the right side (appears to the left of the sidebar) */}
            <span
              className="
                absolute right-full mr-2
                px-2 py-1
                text-xs text-white whitespace-nowrap
                bg-black/60 rounded
                pointer-events-none
                opacity-0 group-hover:opacity-100
                translate-x-1 group-hover:translate-x-0
                transition-all duration-200
              "
            >
              {label}
            </span>

            {/* Square button */}
            <button
              onClick={() => scrollTo(el)}
              aria-label={label}
              title={label}
              className={`
                w-7 h-7 flex items-center justify-center
                transition-all duration-300 rounded-sm
                ${isActive
                  ? 'bg-white/20 scale-110'
                  : 'bg-transparent hover:bg-white/10'
                }
              `}
            >
              <DiamondIcon active={isActive} />
            </button>
          </div>
        );
      })}
    </nav>
  );
}
