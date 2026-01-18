'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function ScrollToHash() {
  const pathname = usePathname();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;

    const elementId = hash.slice(1); // Remove the # character

    // Small delay to ensure the page is fully rendered
    const scrollToElement = () => {
      const element = document.getElementById(elementId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    // Try immediately
    scrollToElement();

    // Also try after a delay for dynamically loaded content
    const timeoutId = setTimeout(scrollToElement, 500);

    return () => clearTimeout(timeoutId);
  }, [pathname]);

  return null;
}
