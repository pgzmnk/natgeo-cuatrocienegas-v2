'use client';

import React from 'react';
import { asImageSrc, isFilled } from '@prismicio/client';
import type { ImageField } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import ShareButton from '@/components/ShareButton';
import LandingPanelWeather from './LandingPanelWeather';
import LandingPanelFacts from './LandingPanelFacts';
import LandingPanelArticles from './LandingPanelArticles';
import { useDrawerContext } from './DrawerContext';

// ─── Panel content ────────────────────────────────────────────────────────────

export interface LandingPanelContentProps {
    articles: ArticlePostDocument[];
    selectedArticleSlug: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
    landingDrawerImage?: ImageField | null;
}

const SECTION_STYLE: React.CSSProperties = {
    paddingBottom: '16px',
    marginBottom: '16px',
    borderBottom: '1px solid rgba(0,0,0,0.12)',
};

export const LandingPanelContent: React.FC<LandingPanelContentProps> = ({
    articles,
    selectedArticleSlug,
    onOpenArticle,
    lang,
    landingDrawerImage,
}) => {
    const drawerContext = useDrawerContext();
    const subtitle = lang === 'es'
        ? 'Un antiguo oasis desértico en Coahuila, México'
        : 'An ancient desert oasis in Coahuila, Mexico';
    const heroBgImage = isFilled.image(landingDrawerImage)
        ? asImageSrc(landingDrawerImage)
        : '/landing-cover.jpg';
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0,
            padding: 0,
            boxSizing: 'border-box',
        }}>
            {/* Hero section with background image — share button at bottom right */}
            <div
                style={{
                    position: 'relative',
                    // Was 25vh/140 — 62.5% of the 40vh sheet on every phone, since both
                    // were vh-derived. Clamped so it scales with the viewport but can
                    // never take the whole peek again.
                    height: 'clamp(96px, 12vh, 200px)',
                    minHeight: 96,
                    background: '#d2c8b9',
                    boxSizing: 'border-box',
                }}
            >
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        borderRadius: 0,
                        border: '1px solid rgba(255,255,255,0.7)',
                        overflow: 'hidden',
                        backgroundImage: `url(${heroBgImage})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                    }}
                >
                    <div
                        style={{
                            position: 'absolute',
                            bottom: 12,
                            right: 12,
                            zIndex: 100,
                            pointerEvents: 'auto',
                            isolation: 'isolate',
                            touchAction: 'manipulation',
                        }}
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            drawerContext?.setDragDisabled(true);
                        }}
                        onPointerUp={() => drawerContext?.setDragDisabled(false)}
                        onPointerLeave={() => drawerContext?.setDragDisabled(false)}
                        onPointerEnter={() => drawerContext?.setDragDisabled(true)}
                    >
                        <ShareButton />
                    </div>
                </div>
            </div>

            <div style={{ padding: '16px 20px 20px', display: 'flex', flexDirection: 'column' }}>
                {/* Title and subtitle section */}
                <div style={{
                    ...SECTION_STYLE,
                    paddingBottom: '12px',
                    marginBottom: '12px',
                }}>
                    <h1 style={{
                        fontFamily: 'var(--font-bamba-bold, sans-serif)',
                        fontSize: '26px',
                        fontWeight: 700,
                        color: 'rgba(0,0,0,0.9)',
                        margin: 0,
                        lineHeight: 1.1,
                        letterSpacing: '-0.01em',
                    }}>
                        Cuatro Ciénegas
                    </h1>
                    <p style={{
                        fontFamily: 'var(--font-averia-serif-libre, serif)',
                        fontSize: '13px',
                        color: 'rgba(0,0,0,0.7)',
                        margin: '6px 0 0',
                        lineHeight: 1.4,
                    }}>
                        {subtitle}
                    </p>
                </div>
                {/* Stories first: this is the panel's purpose and the only navigation
                    into an article. Weather and facts are context and can sit below
                    the fold of the peek state. */}
                <div>
                    <LandingPanelArticles
                        articles={articles}
                        selectedArticleId={selectedArticleSlug}
                        onOpenArticle={onOpenArticle}
                        lang={lang}
                    />
                </div>
                <div style={SECTION_STYLE}>
                    <LandingPanelWeather lang={lang} />
                </div>
                <div style={SECTION_STYLE}>
                    <LandingPanelFacts lang={lang} />
                </div>
            </div>
        </div>
    );
};

export default LandingPanelContent;
