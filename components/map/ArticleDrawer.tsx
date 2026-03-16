'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SimpleLocale } from '@/i18n';
import ArticleDrawerContent from './ArticleDrawerContent';

type DrawerSize = 'inset' | 'full';

interface ArticleDrawerProps {
    slug: string | null;
    lang: SimpleLocale;
    onClose: () => void;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

// Desktop: inset = ~1/3 viewport width, full = viewport minus margins
const DESKTOP_INSET_W = '33vw';
const DESKTOP_FULL_W = '80vw';

// Mobile: inset = 40% height, full = near full-screen
const MOBILE_INSET_H = '40vh';
const MOBILE_FULL_H = 'calc(100dvh - 40px)';

const SHADOW = '-16px 0 48px rgba(0,0,0,0.32), -4px 0 16px rgba(0,0,0,0.18), 0 12px 32px rgba(0,0,0,0.18)';
const MOBILE_SHADOW = '0 -12px 48px rgba(0,0,0,0.28), 0 -4px 16px rgba(0,0,0,0.14), 0 4px 16px rgba(0,0,0,0.1)';

const ChevronLeft = () => (
    <svg width="10" height="18" viewBox="0 0 10 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="8,1 2,9 8,17" />
    </svg>
);

const ChevronRight = () => (
    <svg width="10" height="18" viewBox="0 0 10 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="2,1 8,9 2,17" />
    </svg>
);

export const ArticleDrawer: React.FC<ArticleDrawerProps> = ({ slug, lang, onClose }) => {
    const desktopScrollRef = useRef<HTMLDivElement>(null);
    const mobileScrollRef = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState<DrawerSize>('inset');
    const [tabHovered, setTabHovered] = useState(false);

    // Reset to inset whenever a new article opens
    useEffect(() => {
        if (slug) setSize('inset');
    }, [slug]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (size === 'full') setSize('inset');
                else onClose();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose, size]);

    const toggleSize = () => setSize(s => s === 'inset' ? 'full' : 'inset');

    const handleMobileDragEnd = (_: unknown, info: { offset: { y: number } }) => {
        if (info.offset.y > 80) {
            if (size === 'full') setSize('inset');
            else onClose();
        } else if (info.offset.y < -80) {
            setSize('full');
        }
    };

    return (
        <AnimatePresence>
            {slug && (
                <>
                    {/*
                     * DESKTOP — floating panel over the right side of the map.
                     * Three states: (closed), inset (~1/3 wide), fullscreen.
                     * Tab at mid-height lets the user toggle between inset and full.
                     * overflow: visible on the outer box so the tab can stick out left.
                     */}
                    <motion.div
                        key="desktop-drawer"
                        className="hidden md:block"
                        style={{
                            position: 'fixed',
                            top: 'max(8px, env(safe-area-inset-top))',
                            right: 'max(8px, env(safe-area-inset-right))',
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            zIndex: 50,
                            overflow: 'visible',
                            // No background/border here — those live on the inner content div
                        }}
                        initial={{ x: '100vw', width: DESKTOP_INSET_W }}
                        animate={{ x: 0, width: size === 'full' ? DESKTOP_FULL_W : DESKTOP_INSET_W }}
                        exit={{ x: '100vw' }}
                        transition={SPRING}
                    >
                        {/* Tab — sticks out to the left at mid-height */}
                        <button
                            onClick={toggleSize}
                            onMouseEnter={() => setTabHovered(true)}
                            onMouseLeave={() => setTabHovered(false)}
                            aria-label={size === 'inset' ? 'Expand to fullscreen' : 'Shrink to inset'}
                            style={{
                                position: 'absolute',
                                left: '-28px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: '28px',
                                height: '56px',
                                background: tabHovered ? '#e2dcd2' : '#f5f0e8',
                                border: '1px solid rgba(0,0,0,0.2)',
                                borderRight: 'none',
                                borderRadius: '8px 0 0 8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: tabHovered ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.45)',
                                boxShadow: '-4px 0 12px rgba(0,0,0,0.12)',
                                zIndex: 1,
                                padding: 0,
                                transition: 'background 0.15s, color 0.15s',
                            }}
                        >
                            {size === 'inset' ? <ChevronLeft /> : <ChevronRight />}
                        </button>

                        {/* Content panel — transparent so glassmorphic skeleton shows map through */}
                        <div
                            style={{
                                position: 'absolute',
                                inset: 0,
                                borderRadius: '8px',
                                overflow: 'hidden',
                                border: '1px solid rgba(0,0,0,0.2)',
                                background: 'transparent',
                                boxShadow: SHADOW,
                            }}
                        >
                            <div
                                ref={desktopScrollRef}
                                style={{ height: '100%', overflowY: 'auto' }}
                            >
                                <ArticleDrawerContent
                                    slug={slug}
                                    lang={lang}
                                    scrollContainerRef={desktopScrollRef as React.RefObject<HTMLElement>}
                                />
                            </div>
                        </div>
                    </motion.div>

                    {/*
                     * MOBILE — bottom sheet.
                     * Drag up → fullscreen, drag down from inset → close, drag down from full → inset.
                     * Tap the drag handle to toggle inset ↔ full.
                     */}
                    <motion.div
                        key="mobile-drawer"
                        className="md:hidden"
                        style={{
                            position: 'fixed',
                            left: 'max(8px, env(safe-area-inset-left))',
                            right: 'max(8px, env(safe-area-inset-right))',
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            zIndex: 50,
                            borderRadius: '8px',
                            overflow: 'hidden',
                            border: '1px solid rgba(0,0,0,0.2)',
                            background: 'transparent',
                            boxShadow: MOBILE_SHADOW,
                        }}
                        drag="y"
                        dragConstraints={{ top: 0 }}
                        dragElastic={0.1}
                        onDragEnd={handleMobileDragEnd}
                        initial={{ y: '100vh', height: MOBILE_INSET_H }}
                        animate={{ y: 0, height: size === 'full' ? MOBILE_FULL_H : MOBILE_INSET_H }}
                        exit={{ y: '100vh' }}
                        transition={SPRING}
                    >
                        {/* Drag handle — also tappable to toggle */}
                        <button
                            onClick={toggleSize}
                            style={{
                                width: '100%',
                                display: 'flex',
                                justifyContent: 'center',
                                paddingTop: '12px',
                                paddingBottom: '4px',
                                touchAction: 'none',
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                flexShrink: 0,
                            }}
                            aria-label={size === 'inset' ? 'Expand to fullscreen' : 'Shrink to inset'}
                        >
                            <div
                                style={{
                                    width: '40px',
                                    height: '4px',
                                    borderRadius: '2px',
                                    background: 'rgba(0,0,0,0.18)',
                                }}
                            />
                        </button>
                        <div
                            ref={mobileScrollRef}
                            style={{ height: 'calc(100% - 24px)', overflowY: 'auto' }}
                        >
                            <ArticleDrawerContent
                                slug={slug}
                                lang={lang}
                                scrollContainerRef={mobileScrollRef as React.RefObject<HTMLElement>}
                            />
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default ArticleDrawer;
