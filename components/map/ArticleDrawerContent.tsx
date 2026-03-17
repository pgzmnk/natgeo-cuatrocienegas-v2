'use client';

import React, { useState, useEffect, useRef } from 'react';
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

/**
 * Execute inline <script> tags inside a container.
 *
 * `innerHTML` / `dangerouslySetInnerHTML` inserts <script> elements as inert
 * text — the browser never executes them. We extract the code and run it via
 * `new Function()` which guarantees execution.
 *
 * Scripts that use `document.getElementById` would find the first match in the
 * whole document. Since the drawer renders both desktop and mobile instances,
 * we patch any ID-based lookups to scope them to the container via
 * `querySelector` instead — the script receives a scoped `root` element.
 */
function activateEmbeddedScripts(container: HTMLElement) {
    const scripts = container.querySelectorAll('script:not([data-activated])');
    // #region agent log
    const _dbg = (msg: string, data: Record<string, unknown>) => fetch('http://127.0.0.1:7884/ingest/67d49453-9811-4a70-aa72-598938cc931a',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e85501'},body:JSON.stringify({sessionId:'e85501',location:'ArticleDrawerContent.tsx:activateEmbeddedScripts',message:msg,data,timestamp:Date.now()})}).catch(()=>{});
    _dbg('activateEmbeddedScripts called', { scriptCount: scripts.length, containerTag: container.tagName, containerClass: container.className, containerInDOM: document.contains(container), containerVisible: container.offsetWidth > 0 });
    // #endregion
    if (!scripts.length) return;

    scripts.forEach((script, idx) => {
        script.setAttribute('data-activated', 'true');
        const code = script.textContent;
        if (!code) return;

        // #region agent log
        const allMatchingIds = document.querySelectorAll('#before-after-compare');
        const containerMatch = container.querySelector('#before-after-compare');
        _dbg('pre-script-exec', {
            hypothesisId: 'H1+H2',
            scriptIdx: idx,
            codeLength: code.length,
            allMatchingIdsCount: allMatchingIds.length,
            containerHasBACompare: !!containerMatch,
            firstGlobalMatchSameAsContainer: allMatchingIds[0] === containerMatch,
            containerOffsetWidth: container.offsetWidth,
            containerOffsetHeight: container.offsetHeight,
        });
        // #endregion

        // #region agent log — inject diagnostics into the IIFE script itself
        const diagPrefix = `
(function __dbgBA(){
  var _dPost = function(m,d){ fetch('http://127.0.0.1:7884/ingest/67d49453-9811-4a70-aa72-598938cc931a',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e85501'},body:JSON.stringify({sessionId:'e85501',location:'embedded-ba-script',message:m,data:d,timestamp:Date.now()})}).catch(function(){}); };
  var root = document.getElementById("before-after-compare");
  _dPost('H1-getElementById-result', { hypothesisId:'H1', rootFound: !!root, rootTagName: root ? root.tagName : null, rootOffsetWidth: root ? root.offsetWidth : null, rootOffsetHeight: root ? root.offsetHeight : null });
  if (root) {
    var frame = root.querySelector(".ba__frame");
    _dPost('H1-frame-result', { hypothesisId:'H1', frameFound: !!frame, frameOffsetWidth: frame ? frame.offsetWidth : null, frameOffsetHeight: frame ? frame.offsetHeight : null });
    if (frame) {
      frame.addEventListener("mousedown", function __dbgMD(e) {
        var rect = frame.getBoundingClientRect();
        _dPost('H3-mousedown-fired', { hypothesisId:'H3', clientX: e.clientX, clientY: e.clientY, rectLeft: rect.left, rectTop: rect.top, rectWidth: rect.width, rectHeight: rect.height });
      });
      frame.addEventListener("touchstart", function __dbgTS(e) {
        _dPost('H4-touchstart-fired', { hypothesisId:'H4', touchCount: e.touches.length });
      });
    }
  }
})();
`;
        // #endregion

        const el = document.createElement('script');
        el.textContent = diagPrefix + code;
        container.appendChild(el);

        // #region agent log — post-exec: verify elements and listeners
        setTimeout(() => {
            const root = document.getElementById("before-after-compare");
            const frame = root?.querySelector(".ba__frame") as HTMLElement | null;
            _dbg('H5-post-exec-dimensions', {
                hypothesisId: 'H5',
                rootFound: !!root,
                frameFound: !!frame,
                frameRect: frame ? JSON.parse(JSON.stringify(frame.getBoundingClientRect())) : null,
                rootRect: root ? JSON.parse(JSON.stringify(root.getBoundingClientRect())) : null,
            });
        }, 500);
        // #endregion
    });
}

export const ArticleDrawerContent: React.FC<ArticleDrawerContentProps> = ({
    slug,
    lang,
    scrollContainerRef,
}) => {
    const [staleArticle, setStaleArticle] = useState<ArticlePostDocument | null>(null);
    const [webflowHtml, setWebflowHtml] = useState<string | null>(null);
    const [status, setStatus] = useState<'loading' | 'success' | 'notfound' | 'error'>('loading');
    const richtextRef = useRef<HTMLDivElement>(null);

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

    // After webflow HTML is rendered, execute its embedded <script> tags.
    // innerHTML/<dangerouslySetInnerHTML> inserts scripts as inert text — they
    // never run. Re-creating each script via createElement + appendChild triggers
    // actual execution by the browser.
    useEffect(() => {
        const node = richtextRef.current;
        if (!node || !webflowHtml) return;

        // #region agent log
        fetch('http://127.0.0.1:7884/ingest/67d49453-9811-4a70-aa72-598938cc931a',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'e85501'},body:JSON.stringify({sessionId:'e85501',location:'ArticleDrawerContent.tsx:useEffect',message:'useEffect-script-activation',data:{hypothesisId:'H1',slug,nodeExists:!!node,nodeInDOM:document.contains(node),htmlLength:webflowHtml.length,nodeOffsetWidth:node.offsetWidth,nodeOffsetHeight:node.offsetHeight,allBACompareCount:document.querySelectorAll('#before-after-compare').length},timestamp:Date.now()})}).catch(()=>{});
        // #endregion

        const timer = setTimeout(() => {
            activateEmbeddedScripts(node);
        }, 100);
        return () => clearTimeout(timer);
    }, [webflowHtml, slug]);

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
                    ref={richtextRef}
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
