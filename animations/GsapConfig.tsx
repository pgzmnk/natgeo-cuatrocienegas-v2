'use client';

import { useEffect } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * One-time GSAP/ScrollTrigger configuration.
 *
 * On a phone, collapsing or revealing the URL bar fires `resize` and changes the
 * height of every `100dvh` box on the page (BlockSequence, HorizontalScroll,
 * BeforeAfter). That changes `document.body`'s height, which wakes the
 * ResizeObserver in SmoothScrolling and triggers a full `ScrollTrigger.refresh()`
 * — mid-scroll, on the cheapest device, for a chrome animation the user did not
 * ask for. GSAP ships `ignoreMobileResize` for exactly this case and it was off:
 * a repo-wide grep for `ScrollTrigger.config` returned nothing.
 *
 * It suppresses refresh only on touch devices where just the height changed by
 * less than the toolbar delta. Genuine orientation changes still refresh.
 *
 * This lives in its own component, mounted beside <SmoothScroller />, so that
 * SmoothScrolling.tsx and usePinnedScroll.ts — both on the never-edit list —
 * stay untouched.
 */
const GsapConfig = () => {
    useEffect(() => {
        ScrollTrigger.config({ ignoreMobileResize: true });
    }, []);

    return null;
};

export default GsapConfig;
