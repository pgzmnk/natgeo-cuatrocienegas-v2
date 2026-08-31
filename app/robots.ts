import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/api/',
                    '/slice-simulator/',
                    '/design-system/',
                    // Internal user-testing page with Loom and Calendly CTAs. It
                    // sets indexable metadata and was in neither this list nor the
                    // sitemap exclusion, so Google would have indexed the feedback
                    // funnel on day one.
                    '/en/feedback',
                    '/es/feedback',
                    // Demo route, not part of the published narrative.
                    '/en/demo',
                    '/es/demo',
                ],
            },
        ],
        sitemap: 'https://cienegas.org/sitemap.xml',
    };
}
