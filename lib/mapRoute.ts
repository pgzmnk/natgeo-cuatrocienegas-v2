/**
 * The map is the one route whose URL segment is localised: English serves
 * `/en/map`, Spanish `/es/mapa` — matching the `/es/articulos/…` convention the
 * sitemap already ships.
 *
 * It is also the only localised route backed by the filesystem
 * (`app/[lang]/map`) rather than Prismic. Article sections work in either
 * language for free because the `[[...slug]]` catch-all resolves them against
 * the CMS; `mapa` has no document to resolve, so it needs an explicit rewrite
 * (see `next.config.ts`) and explicit pathname checks.
 *
 * Every `map`/`mapa` decision belongs here. Three slices previously duplicated
 * the `isSpanish ? 'mapa' : 'map'` ternary inline and all three pointed at a
 * route that did not exist, which is how `/es/mapa` shipped as a 404.
 */

export const MAP_SEGMENT = { en: 'map', es: 'mapa' } as const;

/** Canonical map path for a locale — `/en/map` or `/es/mapa`. */
export function mapPath(locale: string): string {
    return locale === 'es' ? `/es/${MAP_SEGMENT.es}` : `/en/${MAP_SEGMENT.en}`;
}

/** True for either locale's map segment. Accepts `map` on `/es` too, since
 *  `/es/map` stays reachable until its redirect resolves. */
export function isMapSegment(segment: string | undefined): boolean {
    return segment === MAP_SEGMENT.en || segment === MAP_SEGMENT.es;
}

/** True for `/en/map`, `/es/mapa`, and the redirecting `/es/map`. */
export function isMapPathname(pathname: string): boolean {
    const segments = (pathname || '').split('/').filter(Boolean);
    return (
        segments.length === 2 &&
        (segments[0] === 'en' || segments[0] === 'es') &&
        isMapSegment(segments[1])
    );
}
