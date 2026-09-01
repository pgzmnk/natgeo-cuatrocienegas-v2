import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Shared chrome for the 404 and error surfaces.
 *
 * These pages are the only ones a reader can reach where nothing else on the
 * site has rendered, so they carry their own type, colour and a way back —
 * without importing Navbar or Footer, both of which depend on CMS fetches that
 * may be exactly what failed.
 */
export default function FallbackShell({
    lang,
    eyebrow,
    title,
    body,
    children,
}: {
    lang: 'en' | 'es';
    eyebrow: string;
    title: string;
    body: string;
    children?: ReactNode;
}) {
    return (
        <main
            className="flex min-h-[100svh] flex-col items-center justify-center px-6 text-center"
            style={{ background: '#000', color: 'var(--color-pink, #FFE8E8)' }}
        >
            <p
                className="mb-4 text-[0.75rem] font-semibold uppercase tracking-[0.18em]"
                style={{ color: 'rgba(255,232,232,0.6)', fontFamily: 'var(--font-switzer, sans-serif)' }}
            >
                {eyebrow}
            </p>

            <h1
                className="mb-5 text-3xl leading-tight sm:text-4xl md:text-5xl"
                style={{ fontFamily: 'var(--font-bamba-bold, sans-serif)', fontWeight: 700 }}
            >
                {title}
            </h1>

            <p
                className="mb-9 max-w-[38ch] text-base leading-relaxed"
                style={{ fontFamily: 'var(--font-averia-serif-libre, serif)', color: 'rgba(255,232,232,0.78)' }}
            >
                {body}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                    href={`/${lang}`}
                    className="inline-flex min-h-[44px] items-center rounded-[14px] bg-[#facc15] px-7 text-black transition-colors hover:bg-[#fbbf24]"
                    style={{ fontFamily: 'var(--font-bamba-bold, sans-serif)', fontWeight: 700 }}
                >
                    {lang === 'es' ? 'Volver al inicio' : 'Back to the story'}
                </Link>
                {children}
            </div>
        </main>
    );
}
