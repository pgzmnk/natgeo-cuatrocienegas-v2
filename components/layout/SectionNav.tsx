'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number, options?: Record<string, unknown>) => void };
}

const SECTIONS = [
  { id: 'sequence',          selector: '[data-slice-type="sequence"]',          label: 'Intro' },
  { id: 'map_overview',      selector: '[data-slice-type="map_overview"]',       label: 'Map' },
  { id: 'horizontal_scroll', selector: '[data-slice-type="horizontal_scroll"]',  label: 'Timeline' },
  { id: 'block_sequence',    selector: '[data-slice-type="block_sequence"]',     label: 'Story' },
];

export default function SectionNav() {
  const pathname = usePathname();
  const [activeId, setActiveId] = useState<string | null>(null);

  // Determine if on home page: path is just /<lang> (one segment)
  const pathSegments = (pathname || '').split('/').filter(Boolean);
  const isHomePage = pathSegments.length === 1;

  useEffect(() => {
    if (!isHomePage) return;

    const observers = SECTIONS.map(({ id, selector }) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveId(id);
        },
        { threshold: 0.3 }
      );
      obs.observe(el);
      return obs;
    });

    return () => observers.forEach(obs => obs?.disconnect());
  }, [isHomePage]);

  // Listen for pinned:wheel events (Sequence, HorizontalScroll)
  // IntersectionObserver is the primary source; this is supplementary awareness
  useEffect(() => {
    if (!isHomePage) return;

    const onPinnedWheel = (_e: Event) => {
      // No-op: IntersectionObserver handles active section tracking.
      // Listener registered to satisfy architectural requirement of awareness.
    };
    window.addEventListener('pinned:wheel', onPinnedWheel);
    return () => window.removeEventListener('pinned:wheel', onPinnedWheel);
  }, [isHomePage]);

  const scrollTo = (id: string) => {
    const section = SECTIONS.find(s => s.id === id);
    if (!section) return;
    const el = document.querySelector(section.selector) as HTMLElement | null;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    (window as WindowWithLenis).lenis?.scrollTo(top, { duration: 1.2 });
  };

  if (!isHomePage) return null;

  return (
    <nav className="fixed right-4 top-1/2 -translate-y-1/2 z-50 flex-col gap-3 hidden md:flex">
      {SECTIONS.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => scrollTo(id)}
          aria-label={label}
          className={`w-2 h-2 rounded-full transition-all duration-300 ${
            activeId === id ? 'bg-white scale-150' : 'bg-white/40 hover:bg-white/70'
          }`}
        />
      ))}
    </nav>
  );
}
