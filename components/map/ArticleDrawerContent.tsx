'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/prismicio';
import { getFullLocale, SimpleLocale } from '@/i18n';
import type { ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from '@/components/ArticleHero';
import LandingPanelArticles from './LandingPanelArticles';
import { MEDIA_SIZES, transformWebflowDrawerImageSrc } from '@/lib/mediaSizing';

type NavigatorConnection = {
    saveData?: boolean;
    effectiveType?: string;
    downlink?: number;
};

type WebflowResult = { html?: string; lightboxUrl?: string; videoUrl?: string } | null;

const webflowFetchCache = new Map<string, Promise<WebflowResult>>();
const prismicFetchCache = new Map<string, Promise<ArticlePostDocument>>();

function fetchWebflowData(slug: string, lang: SimpleLocale): Promise<WebflowResult> {
    const key = `${slug}:${lang}`;
    const cached = webflowFetchCache.get(key);
    if (cached) return cached;

    const promise = fetch(`/api/webflow/${encodeURIComponent(slug)}?locale=${lang}`)
        .then(r => r.ok ? r.json() : null)
        .catch(() => null);

    webflowFetchCache.set(key, promise);
    promise.catch(() => webflowFetchCache.delete(key));

    return promise;
}

function fetchPrismicArticle(slug: string, lang: SimpleLocale): Promise<ArticlePostDocument> {
    const key = `${slug}:${lang}`;
    const cached = prismicFetchCache.get(key);
    if (cached) return cached;

    const client = createClient();
    const fullLocale = getFullLocale(lang);
    const promise = client.getByUID('article_post', slug, { lang: fullLocale }) as Promise<ArticlePostDocument>;
    prismicFetchCache.set(key, promise);
    promise.catch(() => prismicFetchCache.delete(key));
    return promise;
}

const NAVBAR_CONTROL_STYLE: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '44px',
    height: '44px',
    borderRadius: '12px',
    border: '1px solid var(--color-pink)',
    background: '#000000',
    color: 'var(--color-pink)',
    cursor: 'pointer',
    boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
};

interface ArticleDrawerContentProps {
    slug: string;
    lang: SimpleLocale;
    articles: ArticlePostDocument[];
    initialArticle?: ArticlePostDocument | null;
    onOpenArticle: (slug: string) => void;
    scrollContainerRef: React.RefObject<HTMLElement>;
    onClose?: () => void;
    onGalleryFullscreenChange?: (active: boolean) => void;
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
    initialArticle = null,
    onOpenArticle,
    scrollContainerRef,
    onClose,
    onGalleryFullscreenChange,
    compact = false,
}) => {
    const searchParams = useSearchParams();
    const galleryParam = searchParams.get('gallery');
    const isGalleryEnabled = galleryParam === null
        ? true
        : galleryParam.toLowerCase() === 'true';
    const [staleArticle, setStaleArticle] = useState<ArticlePostDocument | null>(null);
    const [webflowHtml, setWebflowHtml] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [shouldLoadGallery, setShouldLoadGallery] = useState(false);
    const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
    const [canRenderPortal, setCanRenderPortal] = useState(false);
    const [status, setStatus] = useState<'loading' | 'success' | 'notfound' | 'error'>('loading');
    const richtextRef = useRef<HTMLDivElement>(null);
    const bodyOverflowRef = useRef('');
    const bodyTouchActionRef = useRef('');

    useEffect(() => {
        let cancelled = false;
        const preloadArticle = initialArticle ?? articles.find((article) => article.uid === slug) ?? null;

        setStatus('loading');
        setWebflowHtml(null);
        setLightboxUrl(null);
        setVideoUrl(null);
        setShouldLoadGallery(false);
        if (preloadArticle) {
            setStaleArticle(preloadArticle);
        }

        const articlePromise = preloadArticle
            ? Promise.resolve(preloadArticle)
            : fetchPrismicArticle(slug, lang);
        const webflowPromise = fetchWebflowData(slug, lang);

        articlePromise
            .then(async (article) => {
                if (cancelled) return;
                setStaleArticle(article);

                const wfRes = await webflowPromise;
                if (cancelled) return;
                setWebflowHtml(wfRes?.html ?? null);
                setLightboxUrl(wfRes?.lightboxUrl ?? null);
                setVideoUrl(wfRes?.videoUrl ?? null);
                setStatus('success');
            })
            .catch((e: unknown) => {
                if (cancelled) return;
                if (e && typeof e === 'object' && 'type' in e && (e as { type: string }).type === 'NotFound') {
                    setStatus('notfound');
                } else {
                    setStatus('error');
                }
            });

        return () => { cancelled = true; };
    }, [slug, lang, initialArticle, articles]);

    useEffect(() => {
        if (typeof document === 'undefined') return;
        setCanRenderPortal(true);
    }, []);

    useEffect(() => {
        if (!isGalleryModalOpen || typeof document === 'undefined') return;

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsGalleryModalOpen(false);
            }
        };

        bodyOverflowRef.current = document.body.style.overflow;
        bodyTouchActionRef.current = document.body.style.touchAction;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.body.style.overflow = bodyOverflowRef.current;
            document.body.style.touchAction = bodyTouchActionRef.current;
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isGalleryModalOpen]);

    useEffect(() => {
        onGalleryFullscreenChange?.(isGalleryModalOpen);
    }, [isGalleryModalOpen, onGalleryFullscreenChange]);

    useEffect(() => {
        return () => {
            onGalleryFullscreenChange?.(false);
        };
    }, [onGalleryFullscreenChange]);

    useEffect(() => {
        if (!lightboxUrl) {
            setIsGalleryModalOpen(false);
        }
    }, [lightboxUrl]);

    useEffect(() => {
        if (!isGalleryEnabled) {
            setShouldLoadGallery(false);
            setIsGalleryModalOpen(false);
        }
    }, [isGalleryEnabled]);

    useEffect(() => {
        if (!lightboxUrl || !isGalleryEnabled) {
            setShouldLoadGallery(false);
            return;
        }

        if (typeof window === 'undefined') return;

        const nav = navigator as Navigator & {
            connection?: NavigatorConnection;
            mozConnection?: NavigatorConnection;
            webkitConnection?: NavigatorConnection;
        };
        const connection = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
        const saveData = Boolean(connection?.saveData);
        const effectiveType = connection?.effectiveType ?? '';
        const downlink = connection?.downlink;
        const hasLowBandwidth =
            saveData ||
            effectiveType.includes('2g') ||
            typeof downlink === 'number' && downlink < 1.5;

        if (hasLowBandwidth) {
            return;
        }

        const scheduleLoad = () => {
            setShouldLoadGallery(true);
        };

        const idleWindow = window as Window & {
            requestIdleCallback?: (
                callback: IdleRequestCallback,
                options?: IdleRequestOptions
            ) => number;
            cancelIdleCallback?: (handle: number) => void;
        };
        const requestIdle = idleWindow.requestIdleCallback;
        const cancelIdle = idleWindow.cancelIdleCallback;

        if (requestIdle && cancelIdle) {
            const id = requestIdle(scheduleLoad, { timeout: 2000 });
            return () => cancelIdle(id);
        }

        const timeout = setTimeout(scheduleLoad, 1200);
        return () => clearTimeout(timeout);
    }, [lightboxUrl, status, isGalleryEnabled]);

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

        // Optimize images: lazy load + cap width for Webflow CDN images
        node.querySelectorAll('img').forEach((img) => {
            img.loading = 'lazy';
            img.decoding = 'async';
            const src = img.getAttribute('src') || '';
            if (typeof window !== 'undefined') {
                img.setAttribute('src', transformWebflowDrawerImageSrc(src, window.innerWidth));
            }
        });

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
                imageSizes={MEDIA_SIZES.heroDrawer}
            />
            {!webflowHtml && !videoUrl && (
                <div className="webflow-richtext webflow-richtext--empty">
                    <p>Content coming soon.</p>
                </div>
            )}
            <div
                ref={richtextRef}
                className="webflow-richtext webflow-richtext--drawer"
                style={webflowHtml ? undefined : { display: 'none' }}
            />
            {lightboxUrl && isGalleryEnabled ? (
                <section className="webflow-lightbox webflow-lightbox--drawer webflow-lightbox--divider">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <p className="webflow-lightbox__title">Photo Gallery</p>
                        <button
                            type="button"
                            onClick={() => setIsGalleryModalOpen(true)}
                            aria-label="Open gallery in fullscreen viewer"
                            style={{
                                ...NAVBAR_CONTROL_STYLE,
                                flexShrink: 0,
                            }}
                        >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="6,2 2,2 2,6" />
                                <line x1="2" y1="2" x2="6.5" y2="6.5" />
                                <polyline points="10,2 14,2 14,6" />
                                <line x1="14" y1="2" x2="9.5" y2="6.5" />
                                <polyline points="2,10 2,14 6,14" />
                                <line x1="2" y1="14" x2="6.5" y2="9.5" />
                                <polyline points="10,14 14,14 14,10" />
                                <line x1="14" y1="14" x2="9.5" y2="9.5" />
                            </svg>
                        </button>
                    </div>
                    {shouldLoadGallery && !isGalleryModalOpen ? (
                        <iframe
                            className="webflow-lightbox__frame webflow-lightbox__frame--article-embedded"
                            src={lightboxUrl}
                            title="Article photo gallery"
                            loading="lazy"
                            allowFullScreen
                        />
                    ) : (
                        <div
                            style={{
                                minHeight: 'min(35vh, 24rem)',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: '0.8rem',
                                padding: '1.25rem',
                                color: 'var(--color-beige)',
                                textAlign: 'center',
                                fontFamily: 'var(--font-averia-serif-libre)',
                                border: '1px solid rgba(208, 200, 180, 0.25)',
                            }}
                        >
                            <p style={{ margin: 0, opacity: 0.82 }}>
                                Photo gallery is paused while the story content finishes loading.
                            </p>
                            <button
                                type="button"
                                onClick={() => setShouldLoadGallery(true)}
                                style={{
                                    border: '1px solid rgba(208, 200, 180, 0.6)',
                                    background: 'transparent',
                                    color: 'var(--color-beige)',
                                    fontFamily: 'var(--font-switzer)',
                                    fontSize: '0.72rem',
                                    letterSpacing: '0.08em',
                                    textTransform: 'uppercase',
                                    padding: '0.55rem 0.8rem',
                                    cursor: 'pointer',
                                }}
                            >
                                Load photo gallery
                            </button>
                        </div>
                    )}
                </section>
            ) : null}
            {videoUrl ? (
                <section className="webflow-lightbox webflow-lightbox--drawer webflow-lightbox--divider">
                    <p className="webflow-lightbox__title">Video</p>
                    <iframe
                        className="webflow-lightbox__frame"
                        src={videoUrl}
                        title="Article video"
                        loading="lazy"
                        allowFullScreen
                    />
                </section>
            ) : null}
            {lightboxUrl && isGalleryEnabled && shouldLoadGallery && canRenderPortal && isGalleryModalOpen
                ? createPortal(
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Photo gallery fullscreen viewer"
                        onClick={() => setIsGalleryModalOpen(false)}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            zIndex: 20050,
                            background: '#000',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 0,
                        }}
                    >
                        <div
                            onClick={(event) => event.stopPropagation()}
                            style={{
                                position: 'relative',
                                width: '100vw',
                                height: '100dvh',
                                borderRadius: 0,
                                overflow: 'hidden',
                                border: 'none',
                                background: '#000',
                                boxShadow: 'none',
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => setIsGalleryModalOpen(false)}
                                aria-label="Close photo gallery fullscreen viewer"
                                style={{
                                    position: 'absolute',
                                    top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
                                    right: '12px',
                                    zIndex: 2,
                                    ...NAVBAR_CONTROL_STYLE,
                                }}
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                    <line x1="3" y1="3" x2="13" y2="13" />
                                    <line x1="13" y1="3" x2="3" y2="13" />
                                </svg>
                            </button>
                            <iframe
                                title="Article photo gallery fullscreen"
                                src={lightboxUrl}
                                loading="lazy"
                                allowFullScreen
                                style={{
                                    width: '100%',
                                    height: '100%',
                                    border: 0,
                                    background: '#000',
                                }}
                            />
                        </div>
                    </div>,
                    document.body
                )
                : null}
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
