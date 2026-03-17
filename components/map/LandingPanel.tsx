'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import LandingPanelWeather from './LandingPanelWeather';
import LandingPanelFacts from './LandingPanelFacts';
import LandingPanelArticles from './LandingPanelArticles';

// ─── Visual constants ────────────────────────────────────────────────────────

const DESKTOP_W = '33vw';
const MOBILE_H = '40vh';

const SPRING = { type: 'spring' as const, stiffness: 300, damping: 30 };
const OPEN_TWEEN = { type: 'tween' as const, duration: 1.8, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] };

const SHADOW = '16px 0 48px rgba(0,0,0,0.28), 4px 0 16px rgba(0,0,0,0.16), 0 12px 32px rgba(0,0,0,0.14)';
const MOBILE_SHADOW = '0 -8px 48px rgba(0,0,0,0.24), 0 -2px 16px rgba(0,0,0,0.12)';

const GLASS_PANEL: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: '8px',
    overflow: 'hidden',
    border: '1px solid rgba(0,0,0,0.18)',
    background: 'rgba(245, 240, 232, 0.90)',
    backdropFilter: 'blur(18px)',
    WebkitBackdropFilter: 'blur(18px)',
};

// ─── Icons ───────────────────────────────────────────────────────────────────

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

const ChevronDown = () => (
    <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1,2 9,8 17,2" />
    </svg>
);

const ChevronUp = () => (
    <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1,8 9,2 17,8" />
    </svg>
);

const ShareIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="2.5" r="1.5" />
        <circle cx="13" cy="13.5" r="1.5" />
        <circle cx="3" cy="8" r="1.5" />
        <line x1="4.4" y1="7.2" x2="11.6" y2="3.3" />
        <line x1="4.4" y1="8.8" x2="11.6" y2="12.7" />
    </svg>
);

// ─── Collapse button (close landing panel) ────────────────────────────────────
//
// Desktop: sits on the right edge of the panel (pointing left = "push me away").
// Mobile: sits on the bottom edge of the panel (pointing down = "dismiss").

interface CollapseButtonProps {
    orientation: 'vertical' | 'horizontal';
    onClick: () => void;
}

const CollapseButton: React.FC<CollapseButtonProps> = ({ orientation, onClick }) => {
    const [hovered, setHovered] = useState(false);
    const isVertical = orientation === 'vertical';

    const base: React.CSSProperties = {
        position: 'absolute',
        background: hovered ? 'rgba(160,148,132,0.72)' : 'rgba(180,168,152,0.55)',
        border: '1px solid rgba(0,0,0,0.28)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.6)',
        padding: 0,
        transition: 'background 0.15s, color 0.15s',
        zIndex: 10,
    };

    const vertical: React.CSSProperties = {
        right: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        width: '28px',
        height: '56px',
        borderRight: 'none',
        borderRadius: '8px 0 0 8px',
        boxShadow: '-4px 0 12px rgba(0,0,0,0.12)',
    };

    const horizontal: React.CSSProperties = {
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '56px',
        height: '28px',
        borderBottom: 'none',
        borderRadius: '8px 8px 0 0',
        boxShadow: '0 -4px 12px rgba(0,0,0,0.12)',
    };

    return (
        <button
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            aria-label="Close landing panel"
            style={{ ...base, ...(isVertical ? vertical : horizontal) }}
        >
            {isVertical ? <ChevronLeft /> : <ChevronDown />}
        </button>
    );
};

// ─── Expand tab (re-open when panel is closed) ────────────────────────────────
//
// Desktop: floating pill on the left edge of the viewport.
// Mobile: floating pill on the bottom-left of the viewport.

interface ExpandTabProps {
    orientation: 'vertical' | 'horizontal';
    onClick: () => void;
}

const ExpandTab: React.FC<ExpandTabProps> = ({ orientation, onClick }) => {
    const [hovered, setHovered] = useState(false);
    const isVertical = orientation === 'vertical';

    const base: React.CSSProperties = {
        position: 'fixed',
        background: hovered ? '#e2dcd2' : '#f5f0e8',
        border: '1px solid rgba(0,0,0,0.2)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.45)',
        padding: 0,
        transition: 'background 0.15s, color 0.15s',
        zIndex: 49,
    };

    const vertical: React.CSSProperties = {
        left: 'max(8px, env(safe-area-inset-left))',
        top: '50%',
        transform: 'translateY(-50%)',
        width: '28px',
        height: '56px',
        borderLeft: 'none',
        borderRadius: '0 8px 8px 0',
        boxShadow: '4px 0 12px rgba(0,0,0,0.12)',
    };

    const horizontal: React.CSSProperties = {
        bottom: 'max(8px, env(safe-area-inset-bottom))',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '56px',
        height: '28px',
        borderBottom: 'none',
        borderRadius: '8px 8px 0 0',
        boxShadow: '0 -4px 12px rgba(0,0,0,0.12)',
    };

    return (
        <button
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            aria-label="Open location panel"
            style={{ ...base, ...(isVertical ? vertical : horizontal) }}
        >
            {isVertical ? <ChevronRight /> : <ChevronUp />}
        </button>
    );
};

// ─── Share button ─────────────────────────────────────────────────────────────

const ShareButton: React.FC = () => {
    const [showCopied, setShowCopied] = useState(false);

    const handleShare = async () => {
        const url = window.location.href;
        if (navigator.share) {
            try { await navigator.share({ url }); } catch { /* dismissed */ }
        } else {
            await navigator.clipboard.writeText(url);
            setShowCopied(true);
            setTimeout(() => setShowCopied(false), 2000);
        }
    };

    return (
        <button
            onClick={handleShare}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(0,0,0,0.12)',
                background: showCopied ? 'rgba(60,180,90,0.15)' : 'rgba(180,168,152,0.28)',
                cursor: 'pointer',
                transition: 'background 0.15s',
                fontFamily: 'var(--font-switzer, sans-serif)',
                fontSize: '12px',
                fontWeight: 500,
                color: showCopied ? 'rgba(30,120,60,0.9)' : 'rgba(0,0,0,0.6)',
            }}
        >
            <ShareIcon />
            {showCopied ? 'Link copied!' : 'Share'}
        </button>
    );
};

// ─── Panel content ────────────────────────────────────────────────────────────

interface PanelContentProps {
    articles: ArticlePostDocument[];
    selectedArticleSlug: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
}

const PanelContent: React.FC<PanelContentProps> = ({
    articles,
    selectedArticleSlug,
    onOpenArticle,
    lang,
}) => {
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            padding: '24px 20px 28px',
            overflowY: 'auto',
            height: '100%',
            boxSizing: 'border-box',
            overscrollBehavior: 'contain',
        }}>
            {/* Identity */}
            <div>
                <h1 style={{
                    fontFamily: 'var(--font-bamba-bold, sans-serif)',
                    fontSize: '26px',
                    fontWeight: 700,
                    color: 'rgba(0,0,0,0.82)',
                    margin: 0,
                    lineHeight: 1.1,
                    letterSpacing: '-0.01em',
                }}>
                    Cuatro Ciénegas
                </h1>
                <p style={{
                    fontFamily: 'var(--font-switzer, sans-serif)',
                    fontSize: '13px',
                    color: 'rgba(0,0,0,0.48)',
                    margin: '6px 0 0',
                    lineHeight: 1.4,
                }}>
                    An ancient desert oasis in Coahuila, Mexico
                </p>
            </div>

            {/* Weather */}
            <LandingPanelWeather />

            {/* Facts */}
            <LandingPanelFacts />

            {/* Articles */}
            <LandingPanelArticles
                articles={articles}
                selectedArticleId={selectedArticleSlug}
                onOpenArticle={onOpenArticle}
                lang={lang}
            />

            {/* Share */}
            <div>
                <ShareButton />
            </div>
        </div>
    );
};

// ─── Main component ───────────────────────────────────────────────────────────

export interface LandingPanelProps {
    open: boolean;
    onClose: () => void;
    onOpen: () => void;
    articles: ArticlePostDocument[];
    selectedArticleSlug: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
}

export const LandingPanel: React.FC<LandingPanelProps> = ({
    open,
    onClose,
    onOpen,
    articles,
    selectedArticleSlug,
    onOpenArticle,
    lang,
}) => {
    return (
        <>
            {/* ── Desktop ── */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        key="landing-desktop"
                        className="hidden md:block"
                        style={{
                            position: 'fixed',
                            top: 'max(8px, env(safe-area-inset-top))',
                            left: 'max(8px, env(safe-area-inset-left))',
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            width: DESKTOP_W,
                            zIndex: 48,
                            overflow: 'visible',
                        }}
                        initial={{ x: '-100vw' }}
                        animate={{ x: 0 }}
                        exit={{ x: '-100vw' }}
                        transition={OPEN_TWEEN}
                    >
                        <div style={{ ...GLASS_PANEL, boxShadow: SHADOW }}>
                            <PanelContent
                                articles={articles}
                                selectedArticleSlug={selectedArticleSlug}
                                onOpenArticle={onOpenArticle}
                                lang={lang}
                            />
                        </div>
                        <CollapseButton orientation="vertical" onClick={onClose} />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Desktop expand tab — visible only when panel is closed */}
            <AnimatePresence>
                {!open && (
                    <motion.div
                        key="landing-desktop-tab"
                        className="hidden md:block"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    >
                        <ExpandTab orientation="vertical" onClick={onOpen} />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Mobile ── */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        key="landing-mobile"
                        className="md:hidden"
                        style={{
                            position: 'fixed',
                            left: 'max(8px, env(safe-area-inset-left))',
                            right: 'max(8px, env(safe-area-inset-right))',
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            height: MOBILE_H,
                            zIndex: 48,
                            overflow: 'visible',
                        }}
                        initial={{ y: '100vh' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100vh' }}
                        transition={SPRING}
                    >
                        <div style={{ ...GLASS_PANEL, boxShadow: MOBILE_SHADOW }}>
                            <PanelContent
                                articles={articles}
                                selectedArticleSlug={selectedArticleSlug}
                                onOpenArticle={onOpenArticle}
                                lang={lang}
                            />
                        </div>
                        <CollapseButton orientation="horizontal" onClick={onClose} />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile expand tab */}
            <AnimatePresence>
                {!open && (
                    <motion.div
                        key="landing-mobile-tab"
                        className="md:hidden"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    >
                        <ExpandTab orientation="horizontal" onClick={onOpen} />
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default LandingPanel;
