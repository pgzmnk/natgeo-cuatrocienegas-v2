'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import type { SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleDrawerContent from './ArticleDrawerContent';
import { DrawerContext } from './DrawerContext';

type DrawerSize = 'inset' | 'full';

interface ArticleDrawerProps {
    maxState?: DrawerSize;
    slug: string | null;
    lang: SimpleLocale;
    articles: ArticlePostDocument[];
    onOpenArticle: (slug: string) => void;
    onClose: () => void;
    onBack?: () => void;
    onSizeChange?: (size: DrawerSize) => void;
    onGalleryFullscreenChange?: (active: boolean) => void;
    children?: React.ReactNode;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };
const OPEN_TWEEN = { type: "tween" as const, duration: 2.0, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] };

// Desktop: inset = ~1/3 viewport width, full = viewport minus margins
const DESKTOP_INSET_W = '33vw';
const DESKTOP_FULL_W = '80vw';

// Mobile: inset = peek state, full = 70vh so collapse button stays below navbar.
// 40vh (267px on a 375x667 phone) was consumed almost entirely by the hero image
// and title block — 260.6px of the 266.8px window — so no story card was ever
// visible without scrolling a sheet that gives no hint it scrolls. The landing
// panel also cannot be expanded: Map3DClient passes maxState='inset', which
// disables the expand tab, making the peek height the only height it ever has.
const MOBILE_INSET_H = '52vh';
const MOBILE_FULL_H = '70vh';

// Height of the mobile sheet's grab handle. The scroller starts below it, so the
// drag surface and the scroll surface never overlap.
const MOBILE_GRAB_H = 28;

const SHADOW = '-16px 0 48px rgba(0,0,0,0.32), -4px 0 16px rgba(0,0,0,0.18), 0 12px 32px rgba(0,0,0,0.18)';
const MOBILE_SHADOW = '0 -12px 40px rgba(0,0,0,0.35), 0 -4px 20px rgba(0,0,0,0.2), 0 16px 32px rgba(0,0,0,0.18)';

// Shared glassmorphism panel style — used for both desktop and mobile content panels
const GLASS_PANEL: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: '8px',
    overflow: 'hidden',
    border: '1px solid rgba(0,0,0,0.2)',
    background: 'rgba(245, 240, 232, 0.88)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
};

// ─── Icon primitives ────────────────────────────────────────────────────────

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

const ChevronUp = () => (
    <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1,8 9,2 17,8" />
    </svg>
);

const ChevronDown = () => (
    <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1,2 9,8 17,2" />
    </svg>
);

// ─── Shared tab button ────────────────────────────────────────────────────────
//
// Desktop (orientation="vertical"): 28×56px pill on the left edge, expands/shrinks drawer width.
// Mobile (orientation="horizontal"): 56×28px pill on the top edge, expands/shrinks drawer height.
// Same visual style (color, border, shadow) in both orientations.

interface DrawerTabButtonProps {
    orientation: 'vertical' | 'horizontal';
    size: DrawerSize;
    hovered: boolean;
    onClick: () => void;
    onHoverChange: (v: boolean) => void;
}

const DrawerTabButton: React.FC<DrawerTabButtonProps> = ({
    orientation,
    size,
    hovered,
    onClick,
    onHoverChange,
}) => {
    const isVertical = orientation === 'vertical';

    const base: React.CSSProperties = {
        position: 'absolute',
        background: hovered ? '#e2dcd2' : '#f5f0e8',
        border: '1px solid rgba(0,0,0,0.2)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.45)',
        padding: 0,
        transition: 'background 0.15s, color 0.15s',
        zIndex: 1,
    };

    const vertical: React.CSSProperties = {
        left: '-28px',
        top: '50%',
        transform: 'translateY(-50%)',
        width: '28px',
        height: '56px',
        borderRight: 'none',
        borderRadius: '8px 0 0 8px',
        boxShadow: '-4px 0 12px rgba(0,0,0,0.12)',
    };

    const horizontal: React.CSSProperties = {
        top: '-28px',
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
            onMouseEnter={() => onHoverChange(true)}
            onMouseLeave={() => onHoverChange(false)}
            aria-label={size === 'inset' ? 'Expand' : 'Close'}
            style={{ ...base, ...(isVertical ? vertical : horizontal) }}
        >
            {isVertical
                ? (size === 'inset' ? <ChevronLeft /> : <ChevronRight />)
                : (size === 'inset' ? <ChevronUp /> : <ChevronDown />)
            }
        </button>
    );
};

// ─── Collapse-to-close button ─────────────────────────────────────────────────
//
// Mirror of DrawerTabButton: sits inside the glass panel on the left edge
// (desktop) or top edge (mobile), always pointing away from the content to
// signal "dismiss". Clicking it calls onClose.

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
        left: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        width: '28px',
        height: '56px',
        borderLeft: 'none',
        borderRadius: '0 8px 8px 0',
        boxShadow: '4px 0 12px rgba(0,0,0,0.12)',
    };

    // Top-RIGHT on mobile, not top-centre. The centre of that 28px band is now the
    // sheet's grab handle, and a 56px close button sat exactly on top of the
    // grabber pill: it hid the affordance, and a drag started in the middle of the
    // strip landed on a <button> instead of moving the sheet. Corner-right is also
    // the more conventional place for a sheet's dismiss control.
    const horizontal: React.CSSProperties = {
        top: 0,
        right: 0,
        width: '56px',
        height: '28px',
        borderTop: 'none',
        borderRight: 'none',
        borderRadius: '0 0 0 8px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
    };

    return (
        <button
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            aria-label="Close article"
            style={{ ...base, ...(isVertical ? vertical : horizontal) }}
        >
            {isVertical ? <ChevronRight /> : <ChevronDown />}
        </button>
    );
};

// ─── Back-to-landing button ────────────────────────────────────────────────
const BackToStoriesButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    return (
        <button
            onClick={onClick}
            aria-label="Back to stories"
            style={{
                position: 'absolute',
                bottom: '20px',
                left: '10px',
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: '#000000',
                border: '1px solid var(--color-pink)',
                boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
                cursor: 'pointer',
                color: 'var(--color-pink)',
                padding: 0,
            }}
        >
            <svg width="11" height="18" viewBox="0 0 11 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9,2 3,9 9,16" />
            </svg>
        </button>
    );
};

// ─── Main component ──────────────────────────────────────────────────────────

export const ArticleDrawer: React.FC<ArticleDrawerProps> = ({ maxState, slug, lang, articles, onOpenArticle, onClose, onBack, onSizeChange, onGalleryFullscreenChange, children }) => {
    const isVisible = !!slug || !!children;
    const desktopScrollRef = useRef<HTMLDivElement>(null);
    const mobileScrollRef = useRef<HTMLDivElement>(null);
    const prevSlugRef = useRef<string | null>(null);
    const [size, setSize] = useState<DrawerSize>('inset');
    const [tabHovered, setTabHovered] = useState(false);
    const [hasEntered, setHasEntered] = useState(false);
    const [dragDisabled, setDragDisabled] = useState(false);
    // Drag is started by hand from the grab handle (see dragListener={false} on
    // the mobile sheet) rather than by framer's own pointerdown listener on the
    // whole sheet. Two separate failures came from that listener owning the
    // entire surface:
    //
    //   1. render/html/use-props.mjs:36-48 writes `touch-action: pan-x` onto any
    //      element with drag="y", but only when `dragListener !== false`. The
    //      inner scroller carries `touch-action: pan-y`, and the effective touch
    //      action is the INTERSECTION down the ancestor chain: pan-x n pan-y is
    //      `none`. WebKit applies that intersection strictly, so on iOS nothing
    //      inside the sheet could pan on either axis — neither the article body
    //      nor the story-card rail.
    //   2. VisualElementDragControls.mjs:417-419 attaches that listener natively
    //      on the sheet element. React 19 delegates its own handlers at the root
    //      container, so the scroller's `onPointerDown={e => e.stopPropagation()}`
    //      runs afterwards and cannot stop it. Every vertical swipe in the body
    //      therefore started a sheet drag, and handleMobileDragEnd turned it into
    //      a resize or a close.
    //
    // Handing the gesture to a dedicated handle scopes `touch-action: none` to
    // 28px of chrome instead of the whole sheet, and leaves the content to scroll.
    const dragControls = useDragControls();
    const [isMdUp, setIsMdUp] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 768 : true
    );

    // Track viewport breakpoint so we mount only one ArticleDrawerContent
    useEffect(() => {
        const mql = window.matchMedia('(min-width: 768px)');
        const onChange = (e: MediaQueryListEvent) => setIsMdUp(e.matches);
        setIsMdUp(mql.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    // Keep current size when switching between articles from inside the drawer.
    // Only force inset on fresh open (null -> slug), or when maxState disallows full.
    useEffect(() => {
        const prevSlug = prevSlugRef.current;
        const isFreshArticleOpen = !prevSlug && !!slug;
        const isArticleSwitch = !!prevSlug && !!slug && prevSlug !== slug;
        const mustClampToInset = maxState === 'inset' && size === 'full';

        if (isFreshArticleOpen) {
            setSize('inset');
            onSizeChange?.('inset');
            setHasEntered(false);
        } else if ((isArticleSwitch || !!slug) && mustClampToInset) {
            setSize('inset');
            onSizeChange?.('inset');
        }

        prevSlugRef.current = slug;
    }, [maxState, onSizeChange, size, slug]);

    // Ensure article content always starts at top when opening/switching.
    // The drawer scroll container is reused, so prior offsets can leak in.
    useEffect(() => {
        if (!slug) return;

        const resetScroll = () => {
            if (desktopScrollRef.current) desktopScrollRef.current.scrollTop = 0;
            if (mobileScrollRef.current) mobileScrollRef.current.scrollTop = 0;
        };

        resetScroll();
        const rafId = window.requestAnimationFrame(resetScroll);
        return () => window.cancelAnimationFrame(rafId);
    }, [slug]);

    // Escape: full → inset → close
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

    const toggleSize = () => {
        const wantFull = size === 'inset';
        const next: DrawerSize = wantFull
            ? (maxState === 'inset' ? 'inset' : 'full')
            : 'inset';
        setSize(next);
        onSizeChange?.(next);
    };

    // Mobile drag: down from full → inset, down from inset → close, up → full
    const handleMobileDragEnd = (_: unknown, info: { offset: { y: number } }) => {
        if (info.offset.y > 80) {
            if (size === 'full') { setSize('inset'); onSizeChange?.('inset'); }
            else onClose();
        } else if (info.offset.y < -80 && maxState !== 'inset') {
            // `maxState !== 'inset'` mirrors the guard toggleSize already has.
            // Without it a swipe up on the LANDING sheet reached 70vh — a state
            // canExpand forbids, so no tab button is rendered for it, and the
            // only way out is CollapseButton, which collapses rather than
            // closes while still labelled "Close article". Pre-existing, but
            // this PR plants a grab pill that advertises exactly that gesture.
            setSize('full'); onSizeChange?.('full');
        }
    };

    const canExpand = maxState !== 'inset';
    const initialArticle = useMemo(
        () => (slug ? articles.find((article) => article.uid === slug) ?? null : null),
        [articles, slug]
    );

    // Single ArticleDrawerContent instance — swap the scroll ref based on viewport
    const articleContent = slug ? (
        <ArticleDrawerContent
            slug={slug}
            lang={lang}
            articles={articles}
            initialArticle={initialArticle}
            onOpenArticle={onOpenArticle}
            scrollContainerRef={(isMdUp ? desktopScrollRef : mobileScrollRef) as React.RefObject<HTMLElement>}
            onClose={onClose}
            onGalleryFullscreenChange={onGalleryFullscreenChange}
            compact
        />
    ) : null;

    // When showing an article, only mount ArticleDrawerContent in the active shell (dedup).
    // When showing landing content (children), both shells get it (original behavior).
    const desktopContent = slug
        ? (isMdUp ? articleContent : null)
        : children;
    const mobileContent = slug
        ? (!isMdUp ? articleContent : null)
        : children;

    return (
        <DrawerContext.Provider value={{ setDragDisabled }}>
            <AnimatePresence>
                {isVisible && (
                    <>
                    {/*
                     * DESKTOP — floating panel on the right side of the map.
                     * overflow: visible so the tab can stick out to the left.
                     */}
                    <motion.div
                        key="desktop-drawer"
                        className="hidden md:block"
                        style={{
                            position: 'fixed',
                            top: 'max(8px, env(safe-area-inset-top))',
                            right: 'max(8px, env(safe-area-inset-right))',
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            zIndex: isVisible ? 10001 : 50,
                            overflow: 'visible',
                        }}
                        initial={{ x: '100vw', width: DESKTOP_INSET_W }}
                        animate={{ x: 0, width: size === 'full' ? DESKTOP_FULL_W : DESKTOP_INSET_W }}
                        exit={{ x: '100vw' }}
                        transition={hasEntered ? SPRING : { x: OPEN_TWEEN, default: SPRING }}
                        onAnimationComplete={() => setHasEntered(true)}
                    >
                        {canExpand && (
                            <DrawerTabButton
                                orientation="vertical"
                                size={size}
                                hovered={tabHovered}
                                onClick={size === 'inset' ? toggleSize : onClose}
                                onHoverChange={setTabHovered}
                            />
                        )}

                        <div style={{ ...GLASS_PANEL, boxShadow: SHADOW }}>
                            <div
                                ref={desktopScrollRef}
                                className="article-drawer-scroll"
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    overflowY: 'auto',
                                    overscrollBehavior: 'contain',
                                    // Both axes, for the same reason as the mobile sheet: a
                                    // touch laptop or an iPad at >=768px gets this shell, and
                                    // `pan-y` here left the nested story-card rail unable to
                                    // pan horizontally.
                                    touchAction: 'pan-x pan-y',
                                }}
                                onPointerDown={(e) => e.stopPropagation()}
                                onWheel={(e) => e.stopPropagation()}
                            >
                                {desktopContent}
                            </div>
                        </div>
                        {slug && onBack && <BackToStoriesButton onClick={onBack} />}
                        <CollapseButton
                            orientation="vertical"
                            onClick={size === 'inset' ? onClose : () => { setSize('inset'); onSizeChange?.('inset'); }}
                        />
                    </motion.div>

                    {/*
                     * MOBILE — floating bottom sheet, mirrors desktop structure.
                     * Three states: inset (40vh peek), full (80vh), closed.
                     * overflow: visible so the horizontal tab can stick up above the panel.
                     * Margins on all sides — same floating style as desktop.
                     */}
                    <motion.div
                        key="mobile-drawer"
                        className="md:hidden"
                        style={{
                            position: 'fixed',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: isVisible ? 10001 : 50,
                            overflow: 'visible',
                        }}
                        drag={!dragDisabled ? "y" : false}
                        dragListener={false}
                        dragControls={dragControls}
                        dragConstraints={{ top: 0 }}
                        dragElastic={0.1}
                        onDragEnd={handleMobileDragEnd}
                        initial={{ y: '100vh', height: MOBILE_INSET_H }}
                        animate={{ y: 0, height: size === 'full' ? MOBILE_FULL_H : MOBILE_INSET_H }}
                        exit={{ y: '100vh' }}
                        transition={hasEntered ? SPRING : { y: OPEN_TWEEN, default: SPRING }}
                    >
                        {canExpand && (
                            <DrawerTabButton
                                orientation="horizontal"
                                size={size}
                                hovered={tabHovered}
                                onClick={size === 'inset' ? toggleSize : onClose}
                                onHoverChange={setTabHovered}
                            />
                        )}

                        <div style={{ ...GLASS_PANEL, boxShadow: MOBILE_SHADOW, borderTop: '2px solid rgba(255,255,255,0.9)' }}>
                            {/*
                              * Grab handle. The only surface that starts a sheet drag, and the
                              * only one carrying `touch-action: none`. It also gives the sheet
                              * the affordance it never had: nothing previously signalled that
                              * it moved at all, so the gesture was both undiscoverable and, by
                              * owning the whole panel, the reason the content would not scroll.
                              */}
                            <div
                                onPointerDown={(e) => { if (!dragDisabled) dragControls.start(e); }}
                                aria-hidden
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    height: MOBILE_GRAB_H,
                                    zIndex: 2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    background: 'rgba(245, 240, 232, 0.92)',
                                    touchAction: 'none',
                                    cursor: 'grab',
                                    // framer sets userSelect/WebkitUserSelect/
                                    // WebkitTouchCallout to 'none' inside the SAME
                                    // `props.drag && props.dragListener !== false`
                                    // gate that writes touch-action (use-props.mjs:36-47),
                                    // so dragListener={false} drops them too. Restored
                                    // HERE ONLY, not on the sheet: on main they applied
                                    // to the whole panel, which meant the article body
                                    // could not be selected and iOS Look-Up/Translate
                                    // was dead over a longread. Scoped to 28px of chrome,
                                    // the drawer body now behaves like the article route.
                                    userSelect: 'none',
                                    WebkitUserSelect: 'none',
                                    WebkitTouchCallout: 'none',
                                }}
                            >
                                <span style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(0,0,0,0.22)' }} />
                            </div>
                            <div
                                ref={mobileScrollRef}
                                className="article-drawer-scroll"
                                style={{
                                    position: 'absolute',
                                    top: MOBILE_GRAB_H,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    overflowY: 'auto',
                                    overscrollBehavior: 'contain',
                                    // Was `pan-y`, which intersected with the story-card rail's
                                    // own `auto` to leave the rail pan-y as well — a horizontal
                                    // swipe on a card moved nothing. Both axes are allowed here;
                                    // overscroll-behavior: contain still stops the gesture
                                    // chaining out to the page behind the sheet.
                                    touchAction: 'pan-x pan-y',
                                    paddingBottom: 'env(safe-area-inset-bottom)',
                                    boxSizing: 'border-box',
                                }}
                                onPointerDown={(e) => e.stopPropagation()}
                                onWheel={(e) => e.stopPropagation()}
                            >
                                {mobileContent}
                            </div>
                        </div>
                        {slug && onBack && <BackToStoriesButton onClick={onBack} />}
                        <CollapseButton
                            orientation="horizontal"
                            onClick={size === 'inset' ? onClose : () => { setSize('inset'); onSizeChange?.('inset'); }}
                        />
                    </motion.div>
                    </>
                )}
            </AnimatePresence>
        </DrawerContext.Provider>
    );
};

export default ArticleDrawer;
