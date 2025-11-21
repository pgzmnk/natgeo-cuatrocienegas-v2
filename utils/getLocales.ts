import { createClient } from '@/prismicio';
import { SimpleLocale, getSimpleLocale } from '@/i18n';
import { PrismicDocument } from '@prismicio/client';
import type { AllDocumentTypes } from '@/prismicio-types';

export interface LocalizedDocument {
    locale: SimpleLocale;
    fullLocale: string;
    uid: string;
    type: string;
    url?: string | undefined;
    title?: string | undefined;
    isActive: boolean;
}

/**
 * Helper function to extract title from different document types
 */
function getDocumentTitle(data: AllDocumentTypes['data']): string | undefined {
    if ('meta_title' in data && data.meta_title) {
        return data.meta_title;
    }
    if ('article_title' in data && data.article_title && Array.isArray(data.article_title)) {
        // For RichTextField, extract text from the first paragraph
        const firstParagraph = data.article_title[0];
        if (firstParagraph && 'text' in firstParagraph) {
            return firstParagraph.text;
        }
    }
    return undefined;
}

/**
 * Construct a fallback URL for documents when the actual URL is not available
 */
function constructFallbackUrl(documentType: string, uid: string, locale: SimpleLocale): string {
    const sectionMap: Record<string, Record<string, string>> = {
        en: {
            'article_post': 'articles',
            'map': 'map',
        },
        es: {
            'article_post': 'articulos',
            'map': 'mapa',
        }
    };

    if (documentType === 'home_page' || documentType === 'home') {
        return `/${locale}`;
    }

    if (documentType === 'page') {
        return `/${locale}/${uid}`;
    }

    const section = sectionMap[locale]?.[documentType];
    if (section) {
        return `/${locale}/${section}/${uid}`;
    }

    return `/${locale}/${uid}`;
}

/**
 * Fetches alternate language versions of a document from Prismic
 * and builds complete locale data with language names and metadata
 */
export async function getDocumentLocales(document: PrismicDocument): Promise<LocalizedDocument[]> {
    const client = createClient();
    const locales: LocalizedDocument[] = [];

    try {
        // Get all alternate language versions
        const alternateLanguages = document.alternate_languages || [];

        // Add current document
        const currentSimpleLocale = getSimpleLocale(document.lang);
        locales.push({
            locale: currentSimpleLocale,
            fullLocale: document.lang,
            uid: document.uid || '',
            type: document.type,
            url: document.url || undefined,
            title: getDocumentTitle(document.data as AllDocumentTypes['data']) || undefined,
            isActive: true
        });

        // Add alternate languages
        for (const alt of alternateLanguages) {
            if (alt.lang && alt.uid) {
                try {
                    // Fetch the alternate document to get its URL and title
                    const altDoc = await client.getByUID(document.type as 'article_post' | 'home_page' | 'page', alt.uid, {
                        lang: alt.lang,
                        fetchOptions: process.env.NODE_ENV === "production"
                            ? { next: { revalidate: 86400 }, cache: 'force-cache' }
                            : { cache: "no-store" }
                    });

                    const altSimpleLocale = getSimpleLocale(alt.lang);
                    locales.push({
                        locale: altSimpleLocale,
                        fullLocale: alt.lang,
                        uid: alt.uid,
                        type: document.type,
                        url: altDoc.url || undefined,
                        title: getDocumentTitle(altDoc.data as AllDocumentTypes['data']) || undefined,
                        isActive: false
                    });
                } catch (error) {
                    console.warn('Failed to fetch alternate document, using fallback URL:', error);
                    // Failed to fetch alternate document, will use fallback URL

                    // Even in fallback, try to construct a proper URL based on the document type and UID
                    const altSimpleLocale = getSimpleLocale(alt.lang);
                    const fallbackUrl = constructFallbackUrl(document.type, alt.uid, altSimpleLocale);

                    locales.push({
                        locale: altSimpleLocale,
                        fullLocale: alt.lang,
                        uid: alt.uid,
                        type: document.type,
                        url: fallbackUrl,
                        isActive: false
                    });
                }
            }
        }

        // Sort locales (current first, then alphabetically)
        return locales.sort((a, b) => {
            if (a.isActive) return -1;
            if (b.isActive) return 1;
            return a.locale.localeCompare(b.locale);
        });

    } catch (error) {
        console.error('Error fetching document locales, returning fallback:', error);
        // Error fetching document locales, return fallback

        // Fallback: return at least the current document
        const currentSimpleLocale = getSimpleLocale(document.lang);
        return [{
            locale: currentSimpleLocale,
            fullLocale: document.lang,
            uid: document.uid || '',
            type: document.type,
            url: document.url || undefined,
            title: getDocumentTitle(document.data as AllDocumentTypes['data']) || undefined,
            isActive: true
        }];
    }
}