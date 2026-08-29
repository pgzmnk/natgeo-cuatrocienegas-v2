'use client';

import { FC, useEffect, useState } from 'react';
import ExploreMapButton from '@/components/map/ExploreMapButton';
import { useLocale } from '@/utils/clientLocaleUtils';
import { mapPath } from '@/lib/mapRoute';
import type { SimpleLocale } from '@/i18n';

/**
 * First-viewport entry point to the 3D map.
 *
 * Without this, the first route to /[lang]/map that a visitor can read is the
 * MapOverview CTA at absTop 6214 — 4.8 viewport heights down on desktop, 5.0 on
 * mobile — and the only affordance above the fold is a 48x48 icon in the navbar
 * whose label exists solely as an aria-label. The word "map" appears nowhere as
 * visible text until scrollY 5134.
 *
 * Deliberately mounted as a sibling of the SliceZone rather than inside
 * slices/Sequence: the hero is a 500vh pinned ScrollTrigger, and a fixed child
 * would be measured into its pin-spacer. It also must not depend on the hero's
 * `isReady`, which waits on an 18.9MB Lottie — the point is to say what this
 * site is while that download is still in flight.
 *
 * Reuses ExploreMapButton so the yellow CTA has one definition rather than a
 * fourth hand-rolled copy. No file in components/map/** is modified.
 */

const COPY = {
    en: {
        label: 'Explore the 3D map',
        aria: 'Explore the 3D map of Cuatro Ciénegas',
        hint: 'Six stories, mapped across the basin',
    },
    es: {
        label: 'Explorar el mapa 3D',
        aria: 'Explorar el mapa 3D de Cuatro Ciénegas',
        hint: 'Seis historias, trazadas en la cuenca',
    },
} as const;

const HeroMapCta: FC = () => {
    const { locale } = useLocale();
    // useLocale() widens to string; narrow here rather than change a shared util.
    const copy = COPY[locale as SimpleLocale] ?? COPY.en;

    // Visible only while the first screen is. Lenis drives the real document
    // scroll (SmoothScrolling constructs it with no custom wrapper), so
    // window.scrollY is authoritative and no library hook is needed.
    const [past, setPast] = useState(false);
    useEffect(() => {
        const onScroll = () => setPast(window.scrollY > window.innerHeight * 0.6);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <div
            className={`fixed inset-x-0 bottom-10 md:bottom-14 z-[var(--z-hero-cta)] flex flex-col items-center gap-3 px-6 transition-opacity duration-500 ${
                past ? 'opacity-0' : 'opacity-100'
            }`}
            // Only the button itself takes pointer events, so the wrapper can
            // never swallow wheel events feeding Lenis / ScrollTrigger.
            style={{ pointerEvents: 'none' }}
            aria-hidden={past}
        >
            <div style={{ pointerEvents: past ? 'none' : 'auto' }}>
                <ExploreMapButton
                    variant="link"
                    href={mapPath(locale)}
                    label={copy.label}
                    ariaLabel={copy.aria}
                    className="w-full justify-center md:w-auto"
                />
            </div>
            <p className="text-caption text-center text-[var(--color-pink)] opacity-80">
                {copy.hint}
            </p>
        </div>
    );
};

export default HeroMapCta;
