'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import FallbackShell from '@/components/layout/FallbackShell';
import { mapPath } from '@/lib/mapRoute';

/**
 * notFound() is called in four places (the catch-all router twice, the map
 * route, and resolveLang). Without this file every one of them rendered Next's
 * bare white 404: no branding, no navigation, no locale, on a National
 * Geographic property.
 *
 * Client component on purpose. The root not-found is rendered as a static page,
 * so reading the locale from `headers()` here makes it dynamic and Next falls
 * back to its internal error document instead — which is exactly the blank page
 * this file exists to replace. usePathname gives the same answer without any
 * server API.
 */
export default function NotFound() {
    const pathname = usePathname() || '';
    const lang = pathname.split('/')[1] === 'es' ? 'es' : 'en';

    const copy = lang === 'es'
        ? {
            eyebrow: 'Error 404',
            title: 'Esta página se secó',
            body: 'El enlace que seguiste no lleva a ninguna parte. La cuenca sigue aquí.',
            map: 'Abrir el mapa',
        }
        : {
            eyebrow: 'Error 404',
            title: 'This page has run dry',
            body: 'The link you followed does not lead anywhere. The basin is still here.',
            map: 'Open the map',
        };

    return (
        <FallbackShell lang={lang} eyebrow={copy.eyebrow} title={copy.title} body={copy.body}>
            <Link
                href={mapPath(lang)}
                className="inline-flex min-h-[44px] items-center rounded-[14px] border border-white/30 px-7 transition-colors hover:bg-white/10"
                style={{ fontFamily: 'var(--font-bamba-bold, sans-serif)', color: 'var(--color-pink, #FFE8E8)' }}
            >
                {copy.map}
            </Link>
        </FallbackShell>
    );
}
