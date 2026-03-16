'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { SimpleLocale } from '@/i18n';
import ArticleDrawerContent from './ArticleDrawerContent';

interface ArticleDrawerProps {
    slug: string | null;
    lang: SimpleLocale;
    onClose: () => void;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

export const ArticleDrawer: React.FC<ArticleDrawerProps> = ({ slug, lang, onClose }) => {
    const desktopScrollRef = useRef<HTMLDivElement>(null);
    const mobileScrollRef = useRef<HTMLDivElement>(null);

    // Escape key closes drawer
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const handleDragEnd = (_: unknown, info: { offset: { y: number } }) => {
        if (info.offset.y > 100) onClose();
    };

    return (
        <AnimatePresence>
            {slug && (
                <>
                    {/* Scrim */}
                    <motion.div
                        className="fixed inset-0 bg-black/40 z-40"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={SPRING}
                        onClick={onClose}
                    />

                    {/* Desktop: right slide */}
                    <motion.div
                        ref={desktopScrollRef}
                        className="fixed right-0 top-0 h-full w-1/2 z-50 bg-[#f5f0e8] overflow-y-auto hidden md:block"
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={SPRING}
                    >
                        {/* Close button */}
                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-black/10 hover:bg-black/20 transition-colors"
                            aria-label="Close"
                        >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M2 2L14 14M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        </button>
                        <ArticleDrawerContent
                            slug={slug}
                            lang={lang}
                            scrollContainerRef={desktopScrollRef as React.RefObject<HTMLElement>}
                        />
                    </motion.div>

                    {/* Mobile: bottom sheet */}
                    <motion.div
                        ref={mobileScrollRef}
                        className="fixed bottom-0 left-0 w-full h-[65vh] z-50 bg-[#f5f0e8] rounded-t-2xl overflow-y-auto md:hidden"
                        drag="y"
                        dragConstraints={{ top: 0 }}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={SPRING}
                    >
                        {/* Drag handle */}
                        <div
                            className="flex justify-center pt-3 pb-2 flex-shrink-0"
                            style={{ touchAction: 'none' }}
                        >
                            <div className="w-12 h-1 bg-gray-400/50 rounded-full" />
                        </div>
                        <ArticleDrawerContent
                            slug={slug}
                            lang={lang}
                            scrollContainerRef={mobileScrollRef as React.RefObject<HTMLElement>}
                        />
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default ArticleDrawer;
