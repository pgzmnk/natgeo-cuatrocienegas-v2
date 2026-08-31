import Link from 'next/link';
import { headers } from 'next/headers';
import FallbackShell from '@/components/layout/FallbackShell';
import { mapPath } from '@/lib/mapRoute';

/**
 * Co-located with the routes that actually call notFound(): the catch-all
 * router (twice), the map route, and resolveLang. Next resolves the NEAREST
 * not-found boundary, and the root app/not-found.tsx is not it for anything
 * thrown inside [lang] — with only that file present a 404 rendered an empty
 * body, which is the blank page this work exists to remove.
 *
 * SERVER component, unlike the root one. [lang] routes are dynamic, so reading
 * headers() here is allowed, and it puts the 404 in the initial HTML. As a
 * client component this rendered nothing until hydration: the streamed Suspense
 * boundary stayed pending, so `curl` and any non-JS client got an empty body.
 * The root app/not-found.tsx must stay client-side — it backs the statically
 * prerendered /_not-found, where a dynamic API would break the render entirely.
 */
export default async function LangNotFound() {
    const h = await headers();
    const pathname = h.get('x-pathname') || h.get('x-invoke-path') || '';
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
