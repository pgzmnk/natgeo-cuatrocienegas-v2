'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/prismicio';
import { getFullLocale, SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from '@/components/ArticleHero';

interface ArticleDrawerContentProps {
    slug: string;
    lang: SimpleLocale;
    scrollContainerRef: React.RefObject<HTMLElement>;
}


const GlassSkeleton = () => (
    <>
        <style>{`
            @keyframes glass-shimmer {
                0%   { background-position: -200% 0; }
                100% { background-position:  200% 0; }
            }
            .glass-shimmer-bar {
                background: linear-gradient(
                    90deg,
                    rgba(200,185,160,0.0) 25%,
                    rgba(200,185,160,0.45) 50%,
                    rgba(200,185,160,0.0) 75%
                );
                background-size: 200% 100%;
                animation: glass-shimmer 1.8s ease-in-out infinite;
                border-radius: 6px;
            }
        `}</style>
        <div
            style={{
                width: '100%',
                minHeight: '100vh',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                background: 'rgba(245, 240, 232, 0.35)',
                padding: '32px 24px',
                boxSizing: 'border-box',
            }}
        >
            {/* Hero image placeholder */}
            <div className="glass-shimmer-bar" style={{ height: '180px', marginBottom: '28px' }} />
            {/* Title */}
            <div className="glass-shimmer-bar" style={{ height: '22px', width: '70%', marginBottom: '12px' }} />
            <div className="glass-shimmer-bar" style={{ height: '22px', width: '45%', marginBottom: '28px' }} />
            {/* Body lines */}
            {[95, 88, 76, 92, 65, 82, 55].map((w, i) => (
                <div
                    key={i}
                    className="glass-shimmer-bar"
                    style={{ height: '13px', width: `${w}%`, marginBottom: '10px' }}
                />
            ))}
        </div>
    </>
);

const NotFoundState = () => (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-8 text-center">
        <p className="font-bamba-bold text-4xl text-[var(--color-pink)] mb-4">404</p>
        <p className="font-averia-serif-libre text-lg text-gray-600 italic">
            This story could not be found.
        </p>
    </div>
);

export const ArticleDrawerContent: React.FC<ArticleDrawerContentProps> = ({
    slug,
    lang,
    scrollContainerRef,
}) => {
    const [staleArticle, setStaleArticle] = useState<ArticlePostDocument | null>(null);
    const [webflowHtml, setWebflowHtml] = useState<string | null>(null);
    const [status, setStatus] = useState<'loading' | 'success' | 'notfound' | 'error'>('loading');

    useEffect(() => {
        let cancelled = false;

        setStatus('loading');
        setWebflowHtml(null);

        (async () => {
            try {
                const client = createClient();
                const fullLocale = getFullLocale(lang);

                const [article, wfRes] = await Promise.all([
                    client.getByUID('article_post', slug, { lang: fullLocale }),
                    fetch(`/api/webflow/${encodeURIComponent(slug)}?locale=${lang}`)
                        .then(r => r.ok ? r.json() : null)
                        .catch(() => null),
                ]);

                if (cancelled) return;
                setStaleArticle(article as ArticlePostDocument);
                setWebflowHtml(wfRes?.html ?? null);
                setStatus('success');
            } catch (e: unknown) {
                if (cancelled) return;
                if (e && typeof e === 'object' && 'type' in e && (e as { type: string }).type === 'NotFound') {
                    setStatus('notfound');
                } else {
                    setStatus('error');
                }
            }
        })();

        return () => { cancelled = true; };
    }, [slug, lang]);

    if (status === 'loading' && !staleArticle) return <GlassSkeleton />;
    if (status === 'notfound') return <NotFoundState />;
    if (status === 'error' && !staleArticle) return <NotFoundState />;

    const article = staleArticle!;

    return (
        <div style={{
            background: '#f5f0e8',
            opacity: status === 'loading' ? 0.55 : 1,
            transition: 'opacity 0.15s',
        }}>
            <ArticleHero
                data={article.data}
                locale={lang}
                containerRef={scrollContainerRef}
            />
            {webflowHtml ? (
                <div
                    className="webflow-richtext"
                    dangerouslySetInnerHTML={{ __html: webflowHtml }}
                />
            ) : (
                <div className="webflow-richtext webflow-richtext--empty">
                    <p>Content coming soon.</p>
                </div>
            )}
        </div>
    );
};

export default ArticleDrawerContent;
