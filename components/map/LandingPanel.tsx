'use client';

import React, { useState } from 'react';
import { asImageSrc, isFilled } from '@prismicio/client';
import type { ImageField } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import LandingPanelWeather from './LandingPanelWeather';
import LandingPanelFacts from './LandingPanelFacts';
import LandingPanelArticles from './LandingPanelArticles';

// ─── Share button ─────────────────────────────────────────────────────────────

const ShareIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="2.5" r="1.5" />
        <circle cx="13" cy="13.5" r="1.5" />
        <circle cx="3" cy="8" r="1.5" />
        <line x1="4.4" y1="7.2" x2="11.6" y2="3.3" />
        <line x1="4.4" y1="8.8" x2="11.6" y2="12.7" />
    </svg>
);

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
    const heroBgImage = isFilled.image(landingDrawerImage)
        ? asImageSrc(landingDrawerImage)
        : '/landing-cover.jpg';
    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0,
            padding: 0,
            overflowY: 'auto',
            height: '100%',
            boxSizing: 'border-box',
            overscrollBehavior: 'contain',
        }}>
            {/* Hero section with background image */}
            <div
                style={{
                    minHeight: '25vh',
                    background: '#d2c8b9',
                    backgroundImage: `url(${heroBgImage})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                }}
            />

            <div style={{ padding: '16px 20px 20px', display: 'flex', flexDirection: 'column' }}>
                {/* Title and subtitle section — share button to the right */}
                <div style={{
                    ...SECTION_STYLE,
                    paddingBottom: '12px',
                    marginBottom: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '16px',
                }}>
                    <div>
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
                            fontFamily: 'var(--font-switzer, sans-serif)',
                            fontSize: '13px',
                            color: 'rgba(0,0,0,0.7)',
                            margin: '6px 0 0',
                            lineHeight: 1.4,
                        }}>
                            An ancient desert oasis in Coahuila, Mexico
                        </p>
                    </div>
                    <div style={{ flexShrink: 0 }}>
                        <ShareButton />
                    </div>
                </div>
                <div style={SECTION_STYLE}>
                    <LandingPanelWeather />
                </div>
                <div style={SECTION_STYLE}>
                    <LandingPanelFacts />
                </div>
                <div>
                    <LandingPanelArticles
                        articles={articles}
                        selectedArticleId={selectedArticleSlug}
                        onOpenArticle={onOpenArticle}
                        lang={lang}
                    />
                </div>
            </div>
        </div>
    );
};

export default LandingPanelContent;
