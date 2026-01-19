import { asText, asImageSrc } from '@prismicio/client';
import type { ArticlePostDocument } from '@/prismicio-types';
import type { LocationData } from '@/components/map/types';
import { SimpleLocale } from '@/i18n';
import { getLocalizedSection } from '@/utils/documentType';

/**
 * Transforms an ArticlePostDocument to LocationData for map markers
 */
export function articleToLocation(
    article: ArticlePostDocument,
    lang: SimpleLocale
): LocationData | null {
    const { data, uid, id } = article;
    
    // Skip articles without GPS coordinates
    if (!data.gps_coordinates?.longitude || !data.gps_coordinates?.latitude) {
        return null;
    }

    const section = getLocalizedSection('articles', lang);
    
    return {
        id,
        title: asText(data.article_title) || data.name || uid || '',
        name: data.name || '',
        description: data.description || '',
        coordinates: [data.gps_coordinates.longitude, data.gps_coordinates.latitude],
        uid: uid || '',
        locale: lang,
        url: `/${lang}/${section}/${uid}`,
        enabled: data.enabled ?? false,
        imageUrl: data.article_main_image?.url ? asImageSrc(data.article_main_image, {
            w: 320, // Small thumbnail for tooltip (2x for retina = 160px actual display)
            h: 240,
            fit: 'crop',
            auto: ['compress', 'format']
        }) : undefined,
    };
}

/**
 * Transforms an array of ArticlePostDocuments to LocationData array
 * Filters out articles without valid GPS coordinates
 */
export function articlesToLocations(
    articles: ArticlePostDocument[],
    lang: SimpleLocale
): LocationData[] {
    return articles
        .map(article => articleToLocation(article, lang))
        .filter((location): location is LocationData => location !== null);
}

