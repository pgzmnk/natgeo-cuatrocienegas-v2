'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { scrollToElement } from '@/utils/scrollTo';

export default function ScrollToHash() {
  const pathname = usePathname();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;

    const elementId = hash.slice(1); // Remove the # character

    const attempt = () => {
      const el = document.getElementById(elementId);
      if (el) scrollToElement(el);
    };

    attempt();
    const timeoutId = setTimeout(attempt, 500);
    return () => clearTimeout(timeoutId);
  }, [pathname]);

  return null;
}
