'use client';

import React, { useState } from 'react';
import { motion, useScroll, useMotionValueEvent } from 'motion/react';
import { PrismicNextImage } from '@prismicio/next';
import TransitionLink from '@/animations/TransitionLink';
import LanguageSwitch from '@/components/LanguageSwitch';
import { PressableButton } from '@/components/PressableButton';
import type { SettingsDocument } from "../../../prismicio-types";
import { useLocale } from '@/utils/clientLocaleUtils';
import { usePathname, useRouter } from 'next/navigation';

interface NavbarProps {
    settings: SettingsDocument;
}

const Navbar: React.FC<NavbarProps> = ({ settings }) => {
    const { locale } = useLocale();
    const pathname = usePathname();
    const router = useRouter();
    const pathSegments = (pathname || '').split('/').filter(Boolean);

    // Concise logic for page detection
    const isHomePage = pathSegments.length === 1; // Only locale segment
    const isMapPage = (
        (pathSegments[0] === 'en' && pathSegments[1] === 'map') ||
        (pathSegments[0] === 'es' && pathSegments[1] === 'mapa')
    );

    const [isVisible, setIsVisible] = useState(true);
    const { scrollY } = useScroll();

    useMotionValueEvent(scrollY, "change", (latest) => {
        const previous = scrollY.getPrevious() || 0;
        const direction = latest > previous ? "down" : "up";

        if (direction === "down" && latest > 100) {
            setIsVisible(false);
        } else if (direction === "up") {
            setIsVisible(true);
        }
    });

    return (
        <motion.header className="fixed top-2 md:top-4 left-4 z-50 w-full py-3 md:py-6 pl-3 lg:pl-6 pr-6 lg:pr-12" initial={{ y: -100, opacity: 0 }} animate={{ y: 0, opacity: isVisible ? 1 : 0 }} transition={{ duration: 0.6, ease: "easeOut" }}>
            <nav className="flex items-center justify-between w-full gap-4">
                <TransitionLink href={`/${locale}`} className={`flex items-center focus:outline-none ${isMapPage ? 'pointer-events-none select-none opacity-0' : ''} ${settings.data.site_logo?.url ? 'pointer-events-none opacity-0' : ''}`} aria-label={`${settings.data.site_title} - Home`} aria-hidden={settings.data.site_logo?.url ? true : undefined} tabIndex={settings.data.site_logo?.url ? -1 : undefined}>
                    {settings.data.site_logo?.url ? (
                        <div className="relative h-12 w-auto" >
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
                    {/* Navigation buttons - concise logic:
                        - Home page: Language switch + Map button
                        - Map page: Home button only
                        - Other pages: Home button + Map button */}

                    {/* Language switch - only on home page */}
                    {isHomePage && <LanguageSwitch currentLocale={locale} />}

                    {/* Home button - show on all pages except home */}
                    {!isHomePage && (
                        <div className="bg-white/20 backdrop-blur-md rounded-xl border border-[var(--color-pink)] shadow-lg shadow-white/10">
                            <PressableButton
                                onPress={() => router.push(`/${locale}`)}
                                className="flex items-center justify-center w-12 h-12 text-[var(--color-pink)] rounded-xl hover:bg-white/10"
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
                        <div className="bg-white/20 backdrop-blur-md rounded-xl border border-[var(--color-pink)] shadow-lg shadow-white/10">
                            <PressableButton
                                onPress={() => router.push(`/${locale}/${locale === 'es' ? 'mapa' : 'map'}`)}
                                className="flex items-center justify-center w-12 h-12 text-[var(--color-pink)] rounded-xl hover:bg-white/10"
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
    );
};

export default Navbar;