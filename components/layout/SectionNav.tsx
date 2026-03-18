'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number, options?: Record<string, unknown>) => void };
}

interface NavSection {
  id: string;
  element: Element;
  label: string;
  iconUrl: string | null;
}

export default function SectionNav() {
  const pathname = usePathname();
  const [sections, setSections] = useState<NavSection[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const pathSegments = (pathname || '').split('/').filter(Boolean);
  const isHomePage = pathSegments.length === 1;

  // Discover all slices and read nav_title / nav_icon from data attributes
  useEffect(() => {
    if (!isHomePage) return;
    const els = Array.from(document.querySelectorAll('[data-slice-type]'));
    const found: NavSection[] = els.map((el, i) => {
      const type = el.getAttribute('data-slice-type') ?? '';
      const rawLabel = el.getAttribute('data-nav-title');
      const iconUrl = el.getAttribute('data-nav-icon') ?? null;
      // Fallback label from type
      const fallback = type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      return {
        id: `${type}-${i}`,
        element: el,
        label: rawLabel || fallback,
        iconUrl,
      };
    });
    setSections(found);
  }, [isHomePage]);

  // IntersectionObserver for active tracking
  useEffect(() => {
    if (!isHomePage || !sections.length) return;
    const observers = sections.map(({ id, element }) => {
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveId(id); },
        { threshold: 0.3 }
      );
      obs.observe(element);
      return obs;
    });
    return () => observers.forEach(obs => obs.disconnect());
  }, [isHomePage, sections]);

  // pinned:wheel awareness
  useEffect(() => {
    if (!isHomePage) return;
    const handler = () => {};
    window.addEventListener('pinned:wheel', handler);
    return () => window.removeEventListener('pinned:wheel', handler);
  }, [isHomePage]);

  const scrollTo = (section: NavSection) => {
    const el = section.element as HTMLElement;
    const top = el.getBoundingClientRect().top + window.scrollY;
    (window as WindowWithLenis).lenis?.scrollTo(top, { duration: 1.2 });
  };

  if (!isHomePage || !sections.length) return null;

  return (
    <nav className="fixed left-0 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col gap-0 bg-black/20 backdrop-blur-sm rounded-r-xl overflow-hidden">
      {sections.map(({ id, label, iconUrl }) => {
        const isActive = activeId === id;
        return (
          <button
            key={id}
            onClick={() => scrollTo(sections.find(s => s.id === id)!)}
            aria-label={label}
            className={`group relative flex items-center px-3 py-3 transition-all duration-300 ${
              isActive ? 'bg-white/20' : 'hover:bg-white/10'
            }`}
          >
            {/* Icon */}
            <div className={`flex-shrink-0 w-7 h-7 flex items-center justify-center transition-all duration-300 ${
              isActive ? 'opacity-100' : 'opacity-50 group-hover:opacity-80'
            }`}>
              {iconUrl ? (
                <Image src={iconUrl} alt="" width={24} height={24} className="w-6 h-6 object-contain" unoptimized />
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" className="text-white">
                  <rect x="5" y="0" width="6" height="6" transform="rotate(45 8 3)" />
                </svg>
              )}
            </div>
            {/* Tooltip label — only on hover, slides in from left */}
            <span className="absolute left-full ml-2 font-bamba-bold text-base whitespace-nowrap bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded-md pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-1 group-hover:translate-x-0">
              {label}
            </span>
            {/* Active indicator line */}
            {isActive && (
              <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-[var(--color-pink)]" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
