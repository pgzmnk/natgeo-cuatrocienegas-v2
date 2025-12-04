import { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/prismicio";
import { getFullLocale, SimpleLocale } from "@/i18n";
import { Map3DClient } from "@/components/map/Map3DClient";

type PageParams = {
    lang: string;
};

interface PageProps {
    params: Promise<PageParams>;
}

export default async function Map3DPage({ params: paramsPromise }: PageProps) {
    const { lang } = await paramsPromise;
    const fullLocale = getFullLocale(lang as SimpleLocale);
    const client = createClient();

    try {
        const articles = await client.getAllByType("article_post", {
            lang: fullLocale,
            orderings: {
                field: "my.article_post.idx",
                direction: "desc",
            },
        });

        return <Map3DClient articles={articles} lang={lang as SimpleLocale} />;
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
    const baseUrl = "https://www.cuatrocienegas.com";
    const currentUrl = `${baseUrl}/${lang}/map-3d`;

    return {
        title: "3D Map - Cuatro Ciénegas",
        description: "Explore Cuatro Ciénegas in 3D",
        metadataBase: new URL(baseUrl),
        alternates: {
            canonical: currentUrl,
            languages: {
                en: `${baseUrl}/en/map-3d`,
                es: `${baseUrl}/es/map-3d`,
            },
        },
        openGraph: {
            title: "3D Map - Cuatro Ciénegas",
            description: "Explore Cuatro Ciénegas in 3D",
            url: currentUrl,
            siteName: "Cuatro Ciénegas",
            type: "website",
        },
    };
}
