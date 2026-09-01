import { MetadataRoute } from 'next';
import { createClient } from '@/prismicio';
import { getLocalizedSection } from '@/utils/documentType';
import type { SimpleLocale } from '@/i18n';

const BASE_URL = 'https://cienegas.org';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const client = createClient();
    const entries: MetadataRoute.Sitemap = [];

    const [homePages, articles, pages] = await Promise.all([
        client.getAllByType('home_page', { lang: '*' }).catch(() => []),
        client.getAllByType('article_post', { lang: '*' }).catch(() => []),
        client.getAllByType('page', { lang: '*' }).catch(() => []),
    ]);

    // Home pages
    for (const page of homePages) {
        const lang = page.lang.split('-')[0];
        entries.push({
            url: `${BASE_URL}/${lang}`,
            lastModified: page.last_publication_date || page.first_publication_date,
            changeFrequency: 'weekly',
            priority: 1.0,
        });
    }

    // Articles
    for (const article of articles) {
        if (article.data.enabled === false) continue;
        const lang = article.lang.split('-')[0] as SimpleLocale;
        const section = getLocalizedSection('articles', lang);
        entries.push({
            url: `${BASE_URL}/${lang}/${section}/${article.uid}`,
            lastModified: article.last_publication_date || article.first_publication_date,
            changeFrequency: 'monthly',
            priority: 0.8,
        });
    }

    // Pages
    //
    // `demo` and `feedback` are internal surfaces that happen to be authored as
    // Prismic `page` documents, so they were swept into the sitemap alongside
    // real content — /en/demo was live in it. A sitemap should list only
    // canonical, indexable URLs; these are now excluded here and disallowed in
    // robots.ts, so the two signals agree.
    const NOT_INDEXABLE = new Set(['demo', 'feedback']);

    for (const page of pages) {
        if (page.uid && NOT_INDEXABLE.has(page.uid)) continue;
        const lang = page.lang.split('-')[0];
        entries.push({
            url: `${BASE_URL}/${lang}/${page.uid}`,
            lastModified: page.last_publication_date || page.first_publication_date,
            changeFrequency: 'monthly',
            priority: 0.6,
        });
    }

    // Map pages (static)
    entries.push(
        { url: `${BASE_URL}/en/map`, changeFrequency: 'monthly', priority: 0.9 },
        { url: `${BASE_URL}/es/mapa`, changeFrequency: 'monthly', priority: 0.9 }
    );

    return entries;
}
