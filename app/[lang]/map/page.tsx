import { Metadata } from "next";
import { notFound } from "next/navigation";
import { asImageSrc } from "@prismicio/client";
import { createClient } from "@/prismicio";
import { getFullLocale, SimpleLocale } from "@/i18n";

import { Map3DClient } from "@/components/map/Map3DClient";
import { mapPath } from '@/lib/mapRoute';

type PageParams = {
    lang: string;
};

interface PageProps {
    params: Promise<PageParams>;
}

export default async function MapPage({ params: paramsPromise }: PageProps) {
    const { lang } = await paramsPromise;
    const fullLocale = getFullLocale(lang as SimpleLocale);
    const client = createClient();

    try {
        const [articles, mapPage] = await Promise.all([
            client.getAllByType("article_post", {
                lang: fullLocale,
                orderings: {
                    field: "my.article_post.idx",
                    direction: "desc",
                },
            }),
            client.getSingle("map2", { lang: fullLocale }),
        ]);

        return (
            <Map3DClient
                articles={articles}
                lang={lang as SimpleLocale}
                landingDrawerImage={mapPage.data.landing_drawer_image}
            />
        );
    } catch (error) {
        console.error("Failed to fetch articles:", error);
        return notFound();
    }
}

export async function generateMetadata({
    params: paramsPromise,
}: {
    params: Promise<PageParams>;
}): Promise<Metadata> {
    const { lang } = await paramsPromise;
    const fullLocale = getFullLocale(lang as SimpleLocale);
    const client = createClient();

    try {
        const page = await client.getSingle("map", { lang: fullLocale });
        const baseUrl = "https://cienegas.org";
        const currentUrl = `${baseUrl}${mapPath(lang)}`;
        const title = page.data.meta_title || "Map - Cuatro Ciénegas";
        const description = page.data.meta_description || "Explore the unique ecosystem of Cuatro Ciénegas, Mexico";
        const imageUrl = page.data.meta_image ? asImageSrc(page.data.meta_image, { w: 1200, h: 630, fit: 'crop' }) : null;

        return {
            title,
            description,
            metadataBase: new URL(baseUrl),
            alternates: {
                canonical: currentUrl,
                languages: {
                    en: `${baseUrl}/en/map`,
                    es: `${baseUrl}/es/mapa`,
                },
            },
            openGraph: {
                title,
                description,
                url: currentUrl,
                siteName: "Cuatro Ciénegas",
                type: "website",
                locale: fullLocale,
                images: imageUrl ? [{ url: imageUrl, width: 1200, height: 630, alt: title }] : [],
            },
            twitter: {
                card: "summary_large_image",
                title,
                description,
                images: imageUrl ? [imageUrl] : [],
            },
            robots: {
                index: true,
                follow: true,
                googleBot: {
                    index: true,
                    follow: true,
                    'max-video-preview': -1,
                    'max-image-preview': 'large',
                    'max-snippet': -1,
                },
            },
        };
    } catch {
        return {
            title: "Map - Cuatro Ciénegas",
            description: "Explore the unique ecosystem of Cuatro Ciénegas, Mexico",
            robots: { index: false },
        };
    }
}
