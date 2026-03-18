'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * Reads `?section=<slice_type>` from the URL and scrolls to the matching
 * `[data-slice-type]` element. Individual slices handle their own
 * sub-params (e.g. HorizontalScroll reads `?card=`).
 */
export default function ScrollToSection() {
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get('section');

  useEffect(() => {
    if (!sectionParam) return;

    const scrollTo = () => {
      const el = document.querySelector(`[data-slice-type="${sectionParam}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    // Try immediately, then retry for dynamically loaded content
    scrollTo();
    const id = setTimeout(scrollTo, 600);
    return () => clearTimeout(id);
  }, [sectionParam]);

  return null;
}
