'use client';

import React, { useState, useEffect } from 'react';
import { SliceZone } from '@prismicio/react';
import { createClient } from '@/prismicio';
import { components } from '@/slices';
import { getFullLocale, SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from '@/components/ArticleHero';

interface ArticleDrawerContentProps {
    slug: string;
    lang: SimpleLocale;
    scrollContainerRef: React.RefObject<HTMLElement>;
}

type FetchState =
    | { status: 'loading' }
    | { status: 'success'; article: ArticlePostDocument }
    | { status: 'notfound' }
    | { status: 'error' };

const GraphPaperSkeleton = () => (
    <div
        className="w-full h-full min-h-[80vh]"
        style={{
            backgroundImage: `
                linear-gradient(to right, rgba(180,160,120,0.15) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(180,160,120,0.15) 1px, transparent 1px)
            `,
            backgroundSize: '24px 24px',
            backgroundColor: '#f5f0e8',
        }}
    />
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
    const [fetchState, setFetchState] = useState<FetchState>({ status: 'loading' });

    useEffect(() => {
        let cancelled = false;

        (async () => {
            if (!cancelled) setFetchState({ status: 'loading' });
            try {
                const client = createClient();
                const fullLocale = getFullLocale(lang);
                const article = await client.getByUID('article_post', slug, { lang: fullLocale });
                if (!cancelled) setFetchState({ status: 'success', article: article as ArticlePostDocument });
            } catch (e: unknown) {
                if (cancelled) return;
                if (e && typeof e === 'object' && 'type' in e && (e as { type: string }).type === 'NotFound') {
                    setFetchState({ status: 'notfound' });
                } else {
                    setFetchState({ status: 'error' });
                }
            }
        })();

        return () => { cancelled = true; };
    }, [slug, lang]);

    if (fetchState.status === 'loading') return <GraphPaperSkeleton />;
    if (fetchState.status === 'notfound') return <NotFoundState />;
    if (fetchState.status === 'error') return <NotFoundState />;

    const { article } = fetchState;

    return (
        <div>
            <ArticleHero
                data={article.data}
                locale={lang}
                containerRef={scrollContainerRef}
            />
            <SliceZone
                slices={article.data.slices}
                components={components}
            />
        </div>
    );
};

export default ArticleDrawerContent;
