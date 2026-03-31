'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@/prismicio';
import { getFullLocale, SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from '@/components/ArticleHero';
import LandingPanelArticles from './LandingPanelArticles';

interface ArticleDrawerContentProps {
    slug: string;
    lang: SimpleLocale;
    articles: ArticlePostDocument[];
    onOpenArticle: (slug: string) => void;
    scrollContainerRef: React.RefObject<HTMLElement>;
    onClose?: () => void;
    /** When true, ArticleHero uses compact layout for mobile drawer */
    compact?: boolean;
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

const NotFoundState = ({ onClose }: { onClose?: () => void }) => (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-8 text-center gap-4">
        <p className="font-bamba-bold text-4xl text-[var(--color-pink)] mb-2">404</p>
        <p className="font-averia-serif-libre text-lg text-gray-600 italic">
            We couldn&apos;t find that article. Close this panel and tap a marker on the map to explore.
        </p>
        {onClose && (
            <button
                onClick={onClose}
                style={{
                    marginTop: '8px',
                    padding: '9px 20px',
                    borderRadius: '8px',
                    border: '1px solid rgba(0,0,0,0.15)',
                    background: 'rgba(180,168,152,0.3)',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-switzer, sans-serif)',
                    fontSize: '13px',
                    fontWeight: 500,
                    color: 'rgba(0,0,0,0.65)',
                    transition: 'background 0.15s',
                }}
            >
                Close panel
            </button>
        )}
    </div>
);

/**
 * Execute inline <script> tags inside a container.
 *
 * `innerHTML` (set manually, not via dangerouslySetInnerHTML) inserts <script>
 * elements as inert text — the browser never executes them. We re-create each
 * script via createElement + appendChild to trigger browser execution.
 */
function activateEmbeddedScripts(container: HTMLElement) {
    const scripts = container.querySelectorAll('script:not([data-activated])');
    if (!scripts.length) return;

    scripts.forEach((script) => {
        script.setAttribute('data-activated', 'true');
        const code = script.textContent;
        if (!code) return;

        const el = document.createElement('script');
        el.textContent = code;
        container.appendChild(el);
    });
}

export const ArticleDrawerContent: React.FC<ArticleDrawerContentProps> = ({
    slug,
    lang,
    articles,
    onOpenArticle,
    scrollContainerRef,
    onClose,
    compact = false,
}) => {
    const [staleArticle, setStaleArticle] = useState<ArticlePostDocument | null>(null);
    const [webflowHtml, setWebflowHtml] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [status, setStatus] = useState<'loading' | 'success' | 'notfound' | 'error'>('loading');
    const richtextRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;

        setStatus('loading');
        setWebflowHtml(null);
        setLightboxUrl(null);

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
                setLightboxUrl(wfRes?.lightboxUrl ?? null);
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

    // Manage richtext DOM manually so React re-renders never replace it.
    // dangerouslySetInnerHTML causes React to replace DOM nodes on any
    // parent re-render, which destroys event listeners attached by embedded
    // scripts (e.g. the before/after image comparison widget).
    const prevHtmlRef = useRef<string | null>(null);
    useEffect(() => {
        const node = richtextRef.current;
        if (!node) return;

        if (!webflowHtml) {
            if (prevHtmlRef.current) {
                node.innerHTML = '';
                prevHtmlRef.current = null;
            }
            return;
        }

        if (prevHtmlRef.current === webflowHtml) return;
        prevHtmlRef.current = webflowHtml;

        node.innerHTML = webflowHtml;

        const timer = setTimeout(() => {
            activateEmbeddedScripts(node);
        }, 100);
        return () => {
            clearTimeout(timer);
            prevHtmlRef.current = null;
        };
    }, [webflowHtml, slug]);

    if (status === 'loading' && !staleArticle) return <GlassSkeleton />;
    if (status === 'notfound') return <NotFoundState onClose={onClose} />;
    if (status === 'error' && !staleArticle) return <NotFoundState onClose={onClose} />;

    const article = staleArticle!;

    return (
        <div style={{
            background: '#f5f0e8',
            opacity: status === 'loading' ? 0.55 : 1,
            transition: 'opacity 0.15s',
            position: 'relative',
        }}>
            <ArticleHero
                data={article.data}
                locale={lang}
                containerRef={scrollContainerRef}
                compact={compact}
                narrowColumn
                slug={slug}
            />
            {!webflowHtml && (
                <div className="webflow-richtext webflow-richtext--empty">
                    <p>Content coming soon.</p>
                </div>
            )}
            <div
                ref={richtextRef}
                className="webflow-richtext webflow-richtext--drawer"
                style={webflowHtml ? undefined : { display: 'none' }}
            />
            {lightboxUrl ? (
                <section className="webflow-lightbox webflow-lightbox--drawer webflow-lightbox--divider">
                    <p className="webflow-lightbox__title">Gallery</p>
                    <iframe
                        className="webflow-lightbox__frame"
                        src={lightboxUrl}
                        title="Article gallery"
                        loading="lazy"
                        allowFullScreen
                    />
                </section>
            ) : null}
            <div style={{
                padding: '12px 20px 20px',
                borderTop: '1px solid rgba(0,0,0,0.12)',
            }}>
                <LandingPanelArticles
                    articles={articles}
                    selectedArticleId={null}
                    onOpenArticle={onOpenArticle}
                    lang={lang}
                    mode="single"
                    excludeSlug={slug}
                />
            </div>
        </div>
    );
};

export default ArticleDrawerContent;
