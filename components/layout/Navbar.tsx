'use client';

import React, { useState } from 'react';
import { motion, useScroll, useMotionValueEvent } from 'motion/react';
import { PrismicNextImage } from '@prismicio/next';
import TransitionLink from '@/animations/TransitionLink';
import LanguageSwitch from '@/components/LanguageSwitch';
import { PressableButton } from '@/components/PressableButton';
import type { SettingsDocument } from "../../prismicio-types";
import { useLocale } from '@/utils/clientLocaleUtils';
import { usePathname } from 'next/navigation';
import { useTransitionRouter } from 'next-view-transitions';
import { pageAnimation } from '@/utils/pageTransition';
import { isMapSegment, mapPath } from '@/lib/mapRoute';

interface NavbarProps {
    settings: SettingsDocument;
}

const Navbar: React.FC<NavbarProps> = ({ settings }) => {
    const { locale } = useLocale();
    const pathname = usePathname();
    const router = useTransitionRouter();
    const pathSegments = (pathname || '').split('/').filter(Boolean);

    // Concise logic for page detection
    const isHomePage = pathSegments.length === 1; // Only locale segment
    const isMapPage = isMapSegment(pathSegments[1]);

    const [isVisible, setIsVisible] = useState(true);
    const { scrollY } = useScroll();
    const lastScrollY = React.useRef(0);

    useMotionValueEvent(scrollY, "change", (latest) => {
        const previous = lastScrollY.current;
        const delta = latest - previous;

        // Always show at the top
        if (latest <= 50) {
            setIsVisible(true);
            lastScrollY.current = latest;
            return;
        }

        // Only react to meaningful scroll changes (threshold of 5px)
        if (Math.abs(delta) < 5) return;

        if (delta > 0 && latest > 100) {
            // Scrolling down and past threshold
            setIsVisible(false);
        } else if (delta < 0) {
            // Scrolling up
            setIsVisible(true);
        }

        lastScrollY.current = latest;
    });

    // Listen for pinned section wheel events (where scrollY doesn't change)
    React.useEffect(() => {
        const onPinnedWheel = (e: Event) => {
            const { up } = (e as CustomEvent).detail;
            setIsVisible(up);
        };
        window.addEventListener('pinned:wheel', onPinnedWheel);
        return () => window.removeEventListener('pinned:wheel', onPinnedWheel);
    }, []);

    const navigateWithTransition = React.useCallback((href: string) => {
        if (!document.startViewTransition) {
            router.push(href);
            return;
        }
        router.push(href, { onTransitionReady: pageAnimation });
    }, [router]);

    return (
        <>
            {/* Yellow banner - only on home page */}
            {isHomePage && (
                <motion.div 
                    className="fixed top-0 left-0 w-full bg-[#FFCC00] text-black text-center py-2.5 md:py-3 px-4 z-[var(--z-nav-banner)] border-b border-black/20"
                    initial={{ y: -50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                >
                    <a
                        href="https://airtable.com/appAuVrP3bg7wy7Pk/pag8u2USGXWyWdfu9/form"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-switzer text-xs md:text-sm font-semibold tracking-wide underline decoration-2 underline-offset-2 hover:decoration-black/60 transition-all duration-200"
                    >
                        {locale === 'es'
                            ? 'Unete a la lista de espera por email para recibir una notificacion cuando lancemos el sitio'
                            : 'Join email waitlist to get notified when the site launches'}
                    </a>
                </motion.div>
            )}
            
            <motion.header className={`fixed left-4 w-full py-3 md:py-6 pl-3 lg:pl-6 pr-6 lg:pr-12 z-[var(--z-nav)] ${isHomePage ? 'top-8 md:top-10' : 'top-2 md:top-4'} ${isMapPage ? 'pointer-events-none' : ''}`} style={isHomePage || isMapPage ? undefined : { mixBlendMode: 'difference' }} initial={{ y: -100, opacity: 0 }} animate={{ y: 0, opacity: isVisible ? 1 : 0 }} transition={{ duration: 0.6, ease: "easeOut" }}>
                <nav className="flex items-center justify-between w-full gap-4">
                <TransitionLink href={`/${locale}`} className={`flex items-center focus:outline-none ${isMapPage ? 'pointer-events-none select-none opacity-0' : ''} ${settings.data.site_logo?.url ? 'pointer-events-none opacity-0' : ''}`} aria-label={`${settings.data.site_title} - Home`} aria-hidden={settings.data.site_logo?.url ? true : undefined} tabIndex={settings.data.site_logo?.url ? -1 : undefined}>
                    {settings.data.site_logo?.url ? (
                        <div className="relative h-12 w-auto">
                            <PrismicNextImage field={settings.data.site_logo} width={0} height={0} className="h-12 w-auto object-contain" priority unoptimized />
                        </div>
                    ) : (
                        <div className="text-2xl font-bold text-white">
                            {settings.data.site_title}
                        </div>
                    )}
                </TransitionLink>

                {/* Right controls */}
                <div className="flex items-center gap-2 lg:ml-auto lg:mr-6">
                    {/* Language switch - only on home page */}
                    {isHomePage && <LanguageSwitch currentLocale={locale} />}

                    {/* Home button - show on all pages except home */}
                    {!isHomePage && !isMapPage && (
                        <div className="rounded-xl">
                            <PressableButton
                                onPress={() => navigateWithTransition(`/${locale}`)}
                                className="flex items-center justify-center w-12 h-12 rounded-xl border border-[var(--color-pink)] bg-black text-[var(--color-pink)] shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#121212] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-pink)]/90 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                                ariaLabel="Go to home"
                                title="Go to home"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9.75L12 3l9 6.75M4.5 10.5V21h15V10.5" />
                                </svg>
                            </PressableButton>
                        </div>
                    )}

                    {/* Map button - show on all pages except map */}
                    {!isMapPage && (
                        <div className="rounded-xl">
                            <PressableButton
                                onPress={() => navigateWithTransition(mapPath(locale))}
                                className="flex items-center justify-center w-12 h-12 rounded-xl border border-[var(--color-pink)] bg-black text-[var(--color-pink)] shadow-[0_8px_24px_rgba(0,0,0,0.28)] hover:bg-[#121212] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-pink)]/90 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                                ariaLabel="Go to map"
                                title="Go to map"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5-2V6l5 2 6-2 5 2v12l-5-2-6 2zM9 8v12M15 6v12" />
                                </svg>
                            </PressableButton>
                        </div>
                    )}
                </div>
            </nav>
        </motion.header>

            {/* Map-only floating home button in topmost layer */}
            {!isHomePage && isMapPage && (
                <div className="fixed top-5 right-8 z-[var(--z-map-home)] pointer-events-auto">
                    <PressableButton
                        onPress={() => navigateWithTransition(`/${locale}`)}
                        className="flex items-center justify-center w-12 h-12 rounded-xl border border-[var(--color-pink)] bg-black text-[var(--color-pink)] shadow-[0_10px_28px_rgba(0,0,0,0.35)] transition-colors hover:bg-[#121212] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-pink)]/90 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                        ariaLabel="Go to home"
                        title="Go to home"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9.75L12 3l9 6.75M4.5 10.5V21h15V10.5" />
                        </svg>
                    </PressableButton>
                </div>
            )}
        </>
    );
};

export default Navbar;