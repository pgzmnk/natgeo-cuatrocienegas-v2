'use client';

import React, { useRef } from 'react';
import { asText } from '@prismicio/client';
import { isFilled, asImageSrc } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import { getLocalizedSection } from '@/utils/documentType';

interface LandingPanelArticlesProps {
    articles: ArticlePostDocument[];
    selectedArticleId: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
}

// On mobile the panel is full-width. Target: 3.5 cards visible at once.
// LandingPanel has 20px padding on each side → 40px total horizontal padding.
// calc((100vw - 40px) / 3.5) ≈ 100px on a 390px iPhone.
const CARD_W = 'calc((100vw - 40px) / 3.5)';
const CARD_GAP = 8;

const LandingPanelArticles: React.FC<LandingPanelArticlesProps> = ({
    articles,
    selectedArticleId,
    onOpenArticle,
    lang,
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const section = getLocalizedSection('articles', lang);
    const storiesLabel = lang === 'es' ? 'Historias' : 'Stories';

    if (!articles.length) return null;

    void section;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{
                fontFamily: 'var(--font-switzer, sans-serif)',
                fontSize: '10px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(0,0,0,0.4)',
                paddingBottom: '2px',
            }}>
                {storiesLabel}
            </div>

            <div
                ref={scrollRef}
                style={{
                    display: 'flex',
                    gap: `${CARD_GAP}px`,
                    overflowX: 'auto',
                    overflowY: 'hidden',
                    overscrollBehavior: 'contain',
                    paddingBottom: '4px',
                    scrollbarWidth: 'none',
                }}
                onWheel={e => {
                    e.stopPropagation();
                    if (scrollRef.current) {
                        e.preventDefault();
                        scrollRef.current.scrollLeft += e.deltaY || e.deltaX;
                    }
                }}
            >
                {[...articles].reverse().map(article => {
                    const title = asText(article.data.article_title) || article.data.name || article.uid || '';
                    const description = article.data.description || '';
                    const category = article.data.content_category || null;
                    const enabled = article.data.enabled ?? false;
                    const isSelected = selectedArticleId === article.uid;

                    const imgSrc = isFilled.image(article.data.article_main_image)
                        ? asImageSrc(article.data.article_main_image, { w: 720 })
                        : null;

                    return (
                        <button
                            key={article.id}
                            onClick={() => enabled && onOpenArticle(article.uid!)}
                            style={{
                                flex: `0 0 ${CARD_W}`,
                                width: CARD_W,
                                textAlign: 'left',
                                borderRadius: '12px',
                                border: isSelected
                                    ? '2px solid rgba(180,120,60,0.6)'
                                    : '1px solid rgba(0,0,0,0.1)',
                                background: '#fff',
                                cursor: enabled ? 'pointer' : 'default',
                                overflow: 'hidden',
                                transition: 'border-color 0.15s, box-shadow 0.15s',
                                boxShadow: isSelected
                                    ? '0 2px 12px rgba(180,120,60,0.18)'
                                    : '0 1px 4px rgba(0,0,0,0.06)',
                                opacity: enabled ? 1 : 0.4,
                                display: 'flex',
                                flexDirection: 'column',
                                padding: 0,
                            }}
                        >
                            {/* Image area — squarish aspect ratio (4:3) */}
                            <div style={{
                                position: 'relative',
                                width: '100%',
                                height: 0,
                                paddingBottom: '75%',
                                background: '#e0d8cc',
                                overflow: 'hidden',
                            }}>
                                {imgSrc && (
                                    <img
                                        src={imgSrc}
                                        alt={article.data.article_main_image?.alt || ''}
                                        style={{
                                            position: 'absolute',
                                            inset: 0,
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'cover',
                                        }}
                                    />
                                )}
                                {category && (
                                    <span style={{
                                        position: 'absolute',
                                        top: '7px',
                                        left: '7px',
                                        padding: '2px 7px',
                                        borderRadius: '4px',
                                        background: 'rgba(255,255,255,0.92)',
                                        fontFamily: 'var(--font-switzer, sans-serif)',
                                        fontSize: '9px',
                                        fontWeight: 600,
                                        letterSpacing: '0.05em',
                                        textTransform: 'uppercase',
                                        color: 'rgba(0,0,0,0.55)',
                                        lineHeight: '16px',
                                        backdropFilter: 'blur(4px)',
                                        WebkitBackdropFilter: 'blur(4px)',
                                    }}>
                                        {category}
                                    </span>
                                )}
                            </div>

                            {/* Text area — compact for small cards */}
                            <div style={{
                                padding: '6px 8px 8px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '3px',
                            }}>
                                <span style={{
                                    fontFamily: 'var(--font-switzer, sans-serif)',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    color: 'rgba(0,0,0,0.78)',
                                    lineHeight: 1.3,
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical' as React.CSSProperties['WebkitBoxOrient'],
                                    overflow: 'hidden',
                                }}>
                                    {title}
                                </span>
                                {description && (
                                    <span style={{
                                        fontFamily: 'var(--font-averia-serif-libre, serif)',
                                        fontSize: '9px',
                                        lineHeight: 1.3,
                                        color: 'rgba(0,0,0,0.42)',
                                        display: '-webkit-box',
                                        WebkitLineClamp: 1,
                                        WebkitBoxOrient: 'vertical' as React.CSSProperties['WebkitBoxOrient'],
                                        overflow: 'hidden',
                                    }}>
                                        {description}
                                    </span>
                                )}
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default LandingPanelArticles;
