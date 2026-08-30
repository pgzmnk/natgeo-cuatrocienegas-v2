interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number, options?: Record<string, unknown>) => void };
}

/**
 * Scroll to a DOM element using Lenis (the smooth-scroll engine exposed on
 * `window.lenis`) when available, falling back to native scrollIntoView.
 *
 * Always use this instead of calling scrollIntoView() directly — calling
 * scrollIntoView() bypasses Lenis and the scroll position gets overridden back
 * to wherever Lenis thinks the page should be.
 */
export function scrollToElement(el: Element, offset = 0): void {
  const top = el.getBoundingClientRect().top + window.scrollY + offset;
  const lenis = (window as WindowWithLenis).lenis;
  if (lenis) {
    lenis.scrollTo(top, { duration: 1.2 });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (offset) window.scrollBy(0, offset);
  }
}
