'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { scrollToElement } from '@/utils/scrollTo';

/**
 * Reads `?section=<slice_type>` from the URL and scrolls to the matching
 * `[data-slice-type]` element using Lenis. Individual slices handle their own
 * sub-params (e.g. HorizontalScroll reads `?card=`).
 */
export default function ScrollToSection() {
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get('section');

  useEffect(() => {
    if (!sectionParam) return;

    const attempt = () => {
      const el = document.querySelector(`[data-slice-type="${sectionParam}"]`);
      if (el) scrollToElement(el);
    };

    // Try at 600ms (Lenis will have initialised) and again at 1500ms (after
    // the Sequence slice releases its scroll lock on image preload).
    const id1 = setTimeout(attempt, 600);
    const id2 = setTimeout(attempt, 1500);
    return () => { clearTimeout(id1); clearTimeout(id2); };
  }, [sectionParam]);

  return null;
}
