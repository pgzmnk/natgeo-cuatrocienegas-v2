import { Metadata } from "next";
import { notFound } from "next/navigation";
import { asImageSrc } from "@prismicio/client";
import { SliceZone } from "@prismicio/react";
import { createClient } from "@/prismicio";
import { components } from "@/slices";
import { getFullLocale, SimpleLocale } from "@/i18n";
import type { Map2DocumentData, ArticlePostDocument } from "@/prismicio-types";
import { MapboxIndex } from "@/components/MapboxIndex";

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

    let page;
    let articles: ArticlePostDocument[] = [];

    try {
        // Fetch the map2 document for page metadata
        page = await client.getSingle("map", { lang: fullLocale });

        // Fetch all articles for the current locale
        articles = await client.getAllByType("article_post", {
            lang: fullLocale,
        });
    } catch (error) {
        console.error("Failed to fetch map document:", error);
        return notFound();
    }

    return (
        <main className="min-h-screen">
            <MapboxIndex />

        </main>
    );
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
        const page = await client.getSingle("map2", { lang: fullLocale });
        const pageData = page.data as Map2DocumentData;
        const baseUrl = "https://www.cuatrocienegas.com";
        const currentUrl = `${baseUrl}/${lang}/map`;

        return {
            title: pageData.meta_title || "Map - Cuatro Ciénegas",
            description: pageData.meta_description || "Explore Cuatro Ciénegas",
            metadataBase: new URL(baseUrl),
            alternates: {
                canonical: currentUrl,
                languages: {
                    en: `${baseUrl}/en/map`,
                    es: `${baseUrl}/es/map`,
                },
            },
            openGraph: {
                title: pageData.meta_title || "Map - Cuatro Ciénegas",
                description: pageData.meta_description || "Explore Cuatro Ciénegas",
                url: currentUrl,
                siteName: "Cuatro Ciénegas",
                type: "website",
                locale: fullLocale,
                images: pageData.meta_image
                    ? [
                        {
                            url: asImageSrc(pageData.meta_image) ?? "",
                            width: 1200,
                            height: 630,
                            alt: pageData.meta_title || "Map - Cuatro Ciénegas",
                        },
                    ]
                    : [],
            },
            twitter: {
                card: "summary_large_image",
                title: pageData.meta_title || "Map - Cuatro Ciénegas",
                description: pageData.meta_description || "Explore Cuatro Ciénegas",
                images: pageData.meta_image
                    ? [asImageSrc(pageData.meta_image) ?? ""]
                    : [],
            },
        };
    } catch {
        return {
            title: "Map - Cuatro Ciénegas",
            robots: { index: false },
        };
    }
}

export async function generateStaticParams() {
    return [{ lang: "en" }, { lang: "es" }];
}

