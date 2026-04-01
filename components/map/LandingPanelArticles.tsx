'use client';

import React, { useRef } from 'react';
import { asText } from '@prismicio/client';
import { isFilled, asImageSrc } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { SimpleLocale } from '@/i18n';
import { getLocalizedSection } from '@/utils/documentType';
import { SOURCE_WIDTHS } from '@/lib/mediaSizing';

interface LandingPanelArticlesProps {
    articles: ArticlePostDocument[];
    selectedArticleId: string | null;
    onOpenArticle: (slug: string) => void;
    lang: SimpleLocale;
    mode?: 'split' | 'single';
    excludeSlug?: string | null;
    singleTitle?: string;
    showCategoryTag?: boolean;
}

// On mobile the panel is full-width. Target: 3.5 cards visible at once.
// LandingPanel has 20px padding on each side → 40px total horizontal padding.
// calc((100vw - 40px) / 3.5) ≈ 100px on a 390px iPhone.
const CARD_W = 'clamp(90px, calc((100vw - 40px) / 3.5), 160px)';
const CARD_GAP = 8;

// Translations for section headers
const content = {
    en: { articlesLabel: 'Articles', galleryLabel: 'Field Notes', moreStoriesLabel: 'Keep exploring', fieldNotesTag: 'Field Notes' },
    es: { articlesLabel: 'Artículos', galleryLabel: 'Notas de campo', moreStoriesLabel: 'Continúa explorando', fieldNotesTag: 'Notas de campo' },
};

interface CardProps {
    article: ArticlePostDocument;
    selectedArticleId: string | null;
    onOpenArticle: (slug: string) => void;
    aspectRatioPercentage: string;
    fieldNotesTag: string;
    showCategoryTag: boolean;
}

const ArticleCard: React.FC<CardProps> = ({
    article,
    selectedArticleId,
    onOpenArticle,
    aspectRatioPercentage,
    fieldNotesTag,
    showCategoryTag,
}) => {
    const title = asText(article.data.article_title) || article.data.name || article.uid || '';
    const description = article.data.description || '';
    const category = article.data.content_category || null;
    const categoryLabel = category === 'gallery'
        ? fieldNotesTag
        : category;
    const enabled = article.data.enabled ?? false;
    const isSelected = selectedArticleId === article.uid;

    const imgSrc = isFilled.image(article.data.article_main_image)
        ? asImageSrc(article.data.article_main_image, { w: SOURCE_WIDTHS.landingCard })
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
            {/* Image area — responsive aspect ratio */}
            <div style={{
                position: 'relative',
                width: '100%',
                height: 0,
                paddingBottom: aspectRatioPercentage,
                background: '#e0d8cc',
                overflow: 'hidden',
            }}>
                {imgSrc && (
                    <img
                        src={imgSrc}
                        alt={article.data.article_main_image?.alt || ''}
                        loading="lazy"
                        decoding="async"
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                        }}
                    />
                )}
                {showCategoryTag && categoryLabel && (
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
                        {categoryLabel}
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
                    fontFamily: 'var(--font-bamba-bold, sans-serif)',
                    fontSize: 'clamp(10px, 2.2vw, 12px)',
                    fontWeight: 700,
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
                        fontSize: 'clamp(10px, 2.6vw, 12px)',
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
};

interface SectionProps {
    title: string;
    articles: ArticlePostDocument[];
    selectedArticleId: string | null;
    onOpenArticle: (slug: string) => void;
    aspectRatioPercentage: string;
    fieldNotesTag: string;
    showCategoryTag: boolean;
}

const ArticlesSection: React.FC<SectionProps> = ({
    title,
    articles,
    selectedArticleId,
    onOpenArticle,
    aspectRatioPercentage,
    fieldNotesTag,
    showCategoryTag,
}) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    if (!articles.length) return null;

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
                {title}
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
                {[...articles].reverse().map(article => (
                    <ArticleCard
                        key={article.id}
                        article={article}
                        selectedArticleId={selectedArticleId}
                        onOpenArticle={onOpenArticle}
                        aspectRatioPercentage={aspectRatioPercentage}
                        fieldNotesTag={fieldNotesTag}
                        showCategoryTag={showCategoryTag}
                    />
                ))}
            </div>
        </div>
    );
};

const LandingPanelArticles: React.FC<LandingPanelArticlesProps> = ({
    articles,
    selectedArticleId,
    onOpenArticle,
    lang,
    mode = 'split',
    excludeSlug = null,
    singleTitle,
    showCategoryTag = false,
}) => {
    const section = getLocalizedSection('articles', lang);
    const t = content[lang] ?? content.en;

    if (!articles.length) return null;

    void section;

    const visibleArticles = articles.filter(article => article.uid !== excludeSlug);

    // Split articles by content_category
    const articlesSection = visibleArticles.filter(
        a => !a.data.content_category || a.data.content_category === 'article'
    );
    const gallerySection = visibleArticles.filter(
        a => a.data.content_category === 'gallery'
    );

    // Desktop: 16:9 aspect ratio (56.25%), Mobile: 4:3 (75%)
    // Using 66.67% (3:2) as a middle ground that's more compact than 4:3
    const aspectRatioPercentage = '56.25%';
    const effectiveShowCategoryTag = mode === 'single' ? true : showCategoryTag;

    if (mode === 'single') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <ArticlesSection
                    title={singleTitle ?? t.moreStoriesLabel}
                    articles={visibleArticles}
                    selectedArticleId={selectedArticleId}
                    onOpenArticle={onOpenArticle}
                    aspectRatioPercentage={aspectRatioPercentage}
                    fieldNotesTag={t.fieldNotesTag}
                    showCategoryTag={effectiveShowCategoryTag}
                />
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <ArticlesSection
                title={t.articlesLabel}
                articles={articlesSection}
                selectedArticleId={selectedArticleId}
                onOpenArticle={onOpenArticle}
                aspectRatioPercentage={aspectRatioPercentage}
                fieldNotesTag={t.fieldNotesTag}
                showCategoryTag={effectiveShowCategoryTag}
            />
            <div style={{ borderTop: '1px solid rgba(0,0,0,0.12)', paddingTop: '12px' }}>
                <ArticlesSection
                    title={t.galleryLabel}
                    articles={gallerySection}
                    selectedArticleId={selectedArticleId}
                    onOpenArticle={onOpenArticle}
                    aspectRatioPercentage={aspectRatioPercentage}
                    fieldNotesTag={t.fieldNotesTag}
                    showCategoryTag={effectiveShowCategoryTag}
                />
            </div>
        </div>
    );
};

export default LandingPanelArticles;
