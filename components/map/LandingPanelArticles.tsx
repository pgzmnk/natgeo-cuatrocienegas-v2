'use client';

import React, { useRef } from 'react';
import { asText } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import { getLocalizedSection } from '@/utils/documentType';

interface LandingPanelArticlesProps {
    articles: ArticlePostDocument[];
    selectedArticleId: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
}

const LandingPanelArticles: React.FC<LandingPanelArticlesProps> = ({
    articles,
    selectedArticleId,
    onOpenArticle,
    lang,
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const section = getLocalizedSection('articles', lang);

    const enabled = articles.filter(a => a.data.enabled);
    if (!enabled.length) return null;

    void section; // used for article URLs if needed in future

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
                Stories
            </div>

            <div
                ref={scrollRef}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    maxHeight: '260px',
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    WebkitOverflowScrolling: 'touch' as React.CSSProperties['WebkitOverflowScrolling'],
                }}
                onWheel={e => {
                    e.stopPropagation();
                    if (scrollRef.current) scrollRef.current.scrollTop += e.deltaY;
                }}
            >
                {[...enabled].reverse().map(article => {
                    const title = asText(article.data.article_title) || article.data.name || article.uid || '';
                    const isSelected = selectedArticleId === article.uid;

                    return (
                        <button
                            key={article.id}
                            onClick={() => onOpenArticle(article.uid!)}
                            style={{
                                textAlign: 'left',
                                padding: '9px 12px',
                                borderRadius: '8px',
                                border: isSelected
                                    ? '1px solid rgba(180,120,60,0.5)'
                                    : '1px solid rgba(0,0,0,0.08)',
                                background: isSelected
                                    ? 'rgba(200,160,80,0.18)'
                                    : 'rgba(180,168,152,0.18)',
                                cursor: 'pointer',
                                transition: 'background 0.15s, border-color 0.15s',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '8px',
                            }}
                        >
                            <span style={{
                                marginTop: '3px',
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: '#f5a623',
                                flexShrink: 0,
                                boxShadow: '0 0 4px rgba(245,166,35,0.6)',
                            }} />
                            <span style={{
                                fontFamily: 'var(--font-switzer, sans-serif)',
                                fontSize: '13px',
                                fontWeight: 500,
                                color: 'rgba(0,0,0,0.72)',
                                lineHeight: 1.35,
                            }}>
                                {title}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default LandingPanelArticles;
