'use client';

import { useEffect } from 'react';
import FallbackShell from '@/components/layout/FallbackShell';

/**
 * Route-level error boundary.
 *
 * Every narrative slice is a client component driving GSAP, Lenis, Mapbox or
 * Three.js. Before this file existed, one uncaught error in any of them
 * unmounted the entire tree and left the reader on a blank page with no way
 * back — the worst possible failure on a storytelling site.
 */
export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('[route error]', error);
    }, [error]);

    const lang =
        typeof window !== 'undefined' && window.location.pathname.split('/')[1] === 'es'
            ? 'es'
            : 'en';

    const copy = lang === 'es'
        ? {
            eyebrow: 'Algo se interrumpió',
            title: 'No pudimos cargar esta parte',
            body: 'Un fallo temporal interrumpió esta sección. Puedes reintentar o volver al inicio.',
            retry: 'Reintentar',
        }
        : {
            eyebrow: 'Something broke',
            title: 'We could not load this part',
            body: 'A temporary fault interrupted this section. You can try again or head back.',
            retry: 'Try again',
        };

    return (
        <FallbackShell lang={lang} eyebrow={copy.eyebrow} title={copy.title} body={copy.body}>
            <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[44px] items-center rounded-[14px] border border-white/30 px-7 transition-colors hover:bg-white/10"
                style={{ fontFamily: 'var(--font-bamba-bold, sans-serif)', color: 'var(--color-pink, #FFE8E8)' }}
            >
                {copy.retry}
            </button>
        </FallbackShell>
    );
}
