'use client';

import { useEffect, useRef } from 'react';
import { isMapPathname } from '@/lib/mapRoute';
import { usePathname } from 'next/navigation';

/**
 * Keeps the reader in the same place when the page reflows.
 *
 * Browser zoom (Cmd +/-) does not change window.scrollY, but it does change
 * every `vh`-derived height on the page, and therefore the total document
 * height. Measured on the landing page at scrollY 7000: the document was
 * 13808px tall at 100%, 11283px zoomed in, and 16992px zoomed out. The same
 * absolute offset was 50.7%, 62.0% and 41.2% of the narrative — so one press
 * of Cmd - moved the reader out of BlockSequence and back into BeforeAfter.
 * The zoom did what it was asked to; it also silently changed the section,
 * which is the part that reads as a bug.
 *
 * So: remember which slice is in view and how far through it we are, and
 * after a reflow restore that instead of the raw pixel offset.
 *
 * Width-triggered only. A height-only resize on a phone is the URL bar moving,
 * not a reflow the reader asked for, and re-anchoring on it would fight the
 * scroll rather than help it — the same reason ScrollTrigger ships
 * `ignoreMobileResize`, which GsapConfig already sets.
 */
const ScrollAnchor = () => {
    const pathname = usePathname();
    const anchor = useRef<{ index: number; fraction: number } | null>(null);

    useEffect(() => {
        // The map route locks page scroll and has no slices to anchor to.
        if (isMapPathname(pathname || '')) return;

        const slices = () => Array.from(document.querySelectorAll('[data-slice-type]'));

        // Which slice is under the middle of the viewport, and how far through it.
        const capture = () => {
            const mid = window.innerHeight / 2;
            const els = slices();
            for (let i = 0; i < els.length; i++) {
                const r = els[i].getBoundingClientRect();
                if (r.bottom > mid && r.top <= mid) {
                    anchor.current = {
                        index: i,
                        fraction: r.height > 0 ? (mid - r.top) / r.height : 0,
                    };
                    return;
                }
            }
        };

        let frame = 0;
        const onScroll = () => {
            if (frame) return;
            frame = requestAnimationFrame(() => { frame = 0; capture(); });
        };

        let lastWidth = window.innerWidth;
        let settle: number | null = null;
        const onResize = () => {
            if (window.innerWidth === lastWidth) return; // height-only: URL bar, not a zoom
            lastWidth = window.innerWidth;
            const a = anchor.current;
            if (!a) return;
            if (settle !== null) window.clearTimeout(settle);
            // Let the reflow finish — and GSAP's own refresh with it — before
            // measuring the slice's new box, or we restore against stale numbers.
            settle = window.setTimeout(() => {
                settle = null;
                const el = slices()[a.index];
                if (!el) return;
                const r = el.getBoundingClientRect();
                const target = r.top + window.scrollY + a.fraction * r.height - window.innerHeight / 2;
                const lenis = (window as unknown as {
                    lenis?: { scrollTo: (t: number, o?: Record<string, unknown>) => void };
                }).lenis;
                const top = Math.max(0, Math.round(target));
                if (lenis) lenis.scrollTo(top, { immediate: true });
                else window.scrollTo(0, top);
            }, 250);
        };

        capture();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
            if (frame) cancelAnimationFrame(frame);
            if (settle !== null) window.clearTimeout(settle);
        };
    }, [pathname]);

    return null;
};

export default ScrollAnchor;
