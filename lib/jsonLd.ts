const BASE_URL = 'https://www.cuatrocienegas.com';

export const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Cuatro Ciénegas',
    url: BASE_URL,
    logo: `${BASE_URL}/logo.png`,
    sameAs: ['https://twitter.com/cuatrocienegas'],
};

export const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Cuatro Ciénegas',
    url: BASE_URL,
    description: 'An interactive exploration of the Cuatro Ciénegas ecosystem in Mexico',
    inLanguage: ['en', 'es'],
    publisher: {
        '@type': 'Organization',
        name: 'National Geographic',
    },
};

export function articleJsonLd({
    title,
    description,
    url,
    imageUrl,
    publishedTime,
    author,
    locale,
}: {
    title: string;
    description: string;
    url: string;
    imageUrl?: string;
    publishedTime?: string;
    author?: string;
    locale: string;
}) {
    return {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: title,
        description,
        url,
        ...(imageUrl && { image: imageUrl }),
        ...(publishedTime && { datePublished: publishedTime }),
        ...(author && { author: { '@type': 'Person', name: author } }),
        publisher: {
            '@type': 'Organization',
            name: 'National Geographic',
            logo: {
                '@type': 'ImageObject',
                url: `${BASE_URL}/logo.png`,
            },
        },
        mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': url,
        },
        inLanguage: locale,
    };
}
