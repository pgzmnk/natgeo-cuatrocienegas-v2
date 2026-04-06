import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/api/', '/slice-simulator/', '/design-system/'],
            },
        ],
        sitemap: 'https://www.cuatrocienegas.com/sitemap.xml',
    };
}
