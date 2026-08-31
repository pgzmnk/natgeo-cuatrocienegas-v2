import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { asImageSrc, asText } from "@prismicio/client";
import { SliceZone } from "@prismicio/react";
import { Suspense } from "react";
import { createClient } from "@/prismicio";
import { components } from "@/slices";
import { getFullLocale, SimpleLocale } from '@/i18n';
import { getDocumentType, PrismicDocumentType, createLocalizedUrl, getLocalizedSection } from '@/utils/documentType';
import type { ArticlePostDocumentData, HomePageDocumentData, PageDocumentData, ArticlePostDocument } from '@/prismicio-types';
import ArticleHero from "@/components/ArticleHero";
import ArticleNavigation, { type ArticleNavigationItem } from "@/components/ArticleNavigation";
import ScrollToHash from "@/components/ScrollToHash";
import ScrollToSection from "@/components/ScrollToSection";
import WebflowRichText from "@/components/WebflowRichText";
import SectionNav from "@/components/layout/SectionNav";
import HeroMapCta from '@/components/landing/HeroMapCta';
import { articleJsonLd } from "@/lib/jsonLd";

import { mapPath } from '@/lib/mapRoute';


type PageParams = {
    lang: string;
    slug?: string[];
};

interface PageProps {
    params: Promise<PageParams>;
}

// Cache configurations for different content types
// const getCacheConfig = (docType: PrismicDocumentType) => {
//     switch (docType) {
//         case PrismicDocumentType.HOME:
//             return { revalidate: 86400, tags: ['home'] }; // 1 day
//         case PrismicDocumentType.ARTICLE_POST:
//             return { revalidate: 86400, tags: ['articles'] }; // 1 day
//         case PrismicDocumentType.PAGE:
//             return { revalidate: 604800, tags: ['pages'] }; // 7 days - static pages
//         default:
//             return { revalidate: 86400, tags: ['default'] }; // 1 day default
//     }
// };

async function fetchDocument(docType: PrismicDocumentType, uid: string, fullLocale: string) {
    const client = createClient();

    switch (docType) {
        case PrismicDocumentType.MAP:
            return await client.getSingle("map", { lang: fullLocale });
        case PrismicDocumentType.HOME:
            return await client.getSingle("home_page", { lang: fullLocale });
        case PrismicDocumentType.ARTICLE_POST:
            return await client.getByUID("article_post", uid, { lang: fullLocale });
        case PrismicDocumentType.MAP2:
            return await client.getSingle("map2", { lang: fullLocale });
        default:
            return await client.getByUID("page", uid, { lang: fullLocale });
    }
}

async function getAdjacentArticles(
    currentUid: string,
    fullLocale: string,
    lang: SimpleLocale
): Promise<{ previous: ArticleNavigationItem | null; next: ArticleNavigationItem | null }> {
    const client = createClient();

    try {
        const allArticles = await client.getAllByType("article_post", {
            lang: fullLocale,
            orderings: [{ field: "my.article_post.idx", direction: "asc" }],
        });

        // Filter articles that have idx and are enabled
        const sortedArticles = allArticles
            .filter((article): article is ArticlePostDocument =>
                article.data.idx !== null &&
                article.data.enabled !== false
            )
            .sort((a, b) => (a.data.idx ?? 0) - (b.data.idx ?? 0));

        const currentIndex = sortedArticles.findIndex(article => article.uid === currentUid);

        if (currentIndex === -1) {
            return { previous: null, next: null };
        }

        const sectionName = getLocalizedSection('articles', lang);

        const previousArticle = currentIndex > 0 ? sortedArticles[currentIndex - 1] : null;
        const nextArticle = currentIndex < sortedArticles.length - 1 ? sortedArticles[currentIndex + 1] : null;

        return {
            previous: previousArticle ? {
                uid: previousArticle.uid || '',
                title: previousArticle.data.article_title,
                image: previousArticle.data.article_main_image,
                href: `/${lang}/${sectionName}/${previousArticle.uid}`,
            } : null,
            next: nextArticle ? {
                uid: nextArticle.uid || '',
                title: nextArticle.data.article_title,
                image: nextArticle.data.article_main_image,
                href: `/${lang}/${sectionName}/${nextArticle.uid}`,
            } : null,
        };
    } catch (error) {
        console.error('Failed to fetch adjacent articles:', error);
        return { previous: null, next: null };
    }
}

export default async function Page({ params: paramsPromise }: PageProps) {
    const params = await paramsPromise;
    const { lang, slug = [] } = params;

    const fullLocale = getFullLocale(lang as SimpleLocale);

    // Skip middleware paths
    const firstSegment = slug[0] || '';
    if (firstSegment === 'api' || firstSegment.endsWith('.xml') || firstSegment.endsWith('.ico') || firstSegment.endsWith('.webmanifest')) {
        return notFound();
    }

    const { docType, uid } = getDocumentType(slug, lang as SimpleLocale);

    // This branch is unreachable in practice and must not import the map page.
    //
    // getDocumentType returns MAP only for the slug ['map'], and app/[lang]/map is
    // a concrete route segment, which Next always resolves ahead of this optional
    // catch-all — so /[lang]/map never arrives here. (/es/mapa is rewritten onto
    // /es/map in next.config beforeFiles, so it lands on the concrete route too.)
    //
    // It mattered because rendering <MapPage> put components/map/Map3DClient.tsx
    // into this route's client reference manifest, and with it mapbox-gl,
    // mapbox-3d-tiles and three — roughly 794 KB gzip of map engine shipped to
    // /en, /es and every article route, none of which ever execute it. A dynamic
    // `await import()` does not help: the App Router still registers client
    // components reached that way in the parent route's graph.
    //
    // Redirecting rather than deleting keeps the behaviour correct if routing
    // precedence ever changes, and references no map module at all.
    if (docType === PrismicDocumentType.MAP) {
        redirect(mapPath(lang as SimpleLocale));
    }

    let page;
    try {
        page = await fetchDocument(docType, uid, fullLocale);
    } catch (error) {
        console.error('Failed to fetch document:', error);
        return notFound();
    }


    // Handle home page (when slug is empty)
    if (docType === PrismicDocumentType.HOME) {
        return (
            <main className="relative">
                <SectionNav />
                <ScrollToSection />
                <SliceZone slices={page.data.slices} components={components} />
                <HeroMapCta />
            </main>
        );
    }


    // Handle individual article pages
    if (docType === PrismicDocumentType.ARTICLE_POST) {
        const articleData = page.data as ArticlePostDocumentData;
        const backgroundColor = articleData.article_main_background_color || '#000000';
        const mainColor = articleData.article_main_font_color || '#ffffff';

        const sectionName = getLocalizedSection('articles', lang as SimpleLocale);
        const articleUrl = `https://cienegas.org/${lang}/${sectionName}/${uid}`;
        const articleTitle = articleData.meta_title || asText(articleData.article_title) || 'Cuatro Ciénegas';
        const articleDescription = articleData.meta_description || articleData.description || 'Explore Cuatro Ciénegas';
        const articleImage = articleData.meta_image?.url || articleData.article_main_image?.url;

        const jsonLd = articleJsonLd({
            title: articleTitle,
            description: articleDescription,
            url: articleUrl,
            imageUrl: articleImage ?? undefined,
            publishedTime: articleData.publication_date || undefined,
            author: articleData.as_told_by || undefined,
            locale: fullLocale,
        });

        return (
            <main
                className={`min-h-screen`}
                style={{
                    backgroundColor,
                    '--article-bg-color': backgroundColor,
                    '--article-text-color': mainColor,
                } as React.CSSProperties}
            >
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
                <ScrollToHash />
                <ArticleHero data={articleData} locale={lang as SimpleLocale} />
                <article className="relative max-w-[900px] mx-auto">
                    <Suspense fallback={<div className="webflow-richtext webflow-richtext--empty"><p>Loading story...</p></div>}>
                        <WebflowRichText
                            slug={uid}
                            locale={lang as SimpleLocale}
                            textColor={mainColor}
                            backgroundColor={backgroundColor}
                        />
                    </Suspense>
                </article>
            </main>
        );
    }


    // Handle other pages
    return (
        <main className="min-h-screen text-white">
            <SliceZone slices={page.data.slices} components={components} />
        </main>
    );
}

export async function generateMetadata({
    params: paramsPromise,
    searchParams: searchParamsPromise,
}: {
    params: Promise<PageParams>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
    const params = await paramsPromise;
    const searchParams = await searchParamsPromise;
    const { lang, slug = [] } = params;

    const firstSegment = slug[0] || '';
    if (firstSegment === 'api' || firstSegment.endsWith('.xml') || firstSegment.endsWith('.ico') || firstSegment.endsWith('.webmanifest')) {
        return {
            title: 'Not Found',
            robots: { index: false },
        };
    }

    const fullLocale = getFullLocale(lang as SimpleLocale);
    const { docType, uid } = getDocumentType(slug, lang as SimpleLocale);

    // Handle map page metadata
    if (docType === PrismicDocumentType.MAP) {
        const client = createClient();
        try {
            const page = await client.getSingle("map", { lang: fullLocale });
            const baseUrl = 'https://cienegas.org';
            const currentUrl = `${baseUrl}/${lang}/map`;
            const defaultMapDescription = 'Explore the unique ecosystem of Cuatro Ciénegas, Mexico';
            const title = page.data.meta_title || 'Map - Cuatro Ciénegas';
            const description = page.data.meta_description || defaultMapDescription;
            const imageUrl = page.data.meta_image ? asImageSrc(page.data.meta_image, { w: 1200, h: 630, fit: 'crop' }) : null;

            return {
                title,
                description,
                metadataBase: new URL(baseUrl),
                alternates: {
                    canonical: currentUrl,
                    languages: {
                        'en': `${baseUrl}/en/map`,
                        'es': `${baseUrl}/es/map`,
                    }
                },
                openGraph: {
                    title,
                    description,
                    url: currentUrl,
                    siteName: 'Cuatro Ciénegas',
                    type: 'website',
                    locale: fullLocale,
                    images: imageUrl ? [{ url: imageUrl, width: 1200, height: 630, alt: title }] : [],
                },
                twitter: {
                    card: 'summary_large_image',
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
                    }
                }
            };
        } catch {
            return {
                title: 'Map - Cuatro Ciénegas',
                description: 'Explore the unique ecosystem of Cuatro Ciénegas, Mexico',
            };
        }
    }

    try {
        const page = await fetchDocument(docType, uid, fullLocale);
        const baseUrl = 'https://cienegas.org';
        const currentUrl = slug.length > 0 ? `${baseUrl}/${lang}/${slug.join('/')}` : `${baseUrl}/${lang}`;

        const pageData = page.data as ArticlePostDocumentData | HomePageDocumentData | PageDocumentData;
        const defaultDescription = 'Explore the unique ecosystem of Cuatro Ciénegas, Mexico';

        // Check for timeline card deep-link: ?section=horizontal_scroll&card=N
        const sectionParam = typeof searchParams.section === 'string' ? searchParams.section : null;
        const cardParamRaw = typeof searchParams.card === 'string' ? parseInt(searchParams.card, 10) : NaN;
        const cardIdx = !isNaN(cardParamRaw) ? (cardParamRaw <= 0 ? 0 : cardParamRaw - 1) : NaN;
        if (sectionParam === 'horizontal_scroll' && !isNaN(cardIdx) && docType === PrismicDocumentType.HOME) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const slices = (pageData as any).slices as any[] | undefined;
            const hSlice = slices?.find((s) => s.slice_type === 'horizontal_scroll');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const item = hSlice?.primary?.timeline?.[cardIdx] as {
                year?: string;
                year_subtitle?: Parameters<typeof asText>[0];
                description?: Parameters<typeof asText>[0];
                image?: { url?: string };
                article?: { id?: string; uid?: string; type?: string; link_type?: string };
            } | undefined;
            if (item) {
                let cardTitle = item.year ? `${item.year} — Cuatro Ciénegas` : (pageData.meta_title || 'Cuatro Ciénegas');
                // Use card's own description/subtitle fields first
                let cardDescription = asText(item.description) || asText(item.year_subtitle) || defaultDescription;
                let cardImage = item.image?.url ?? null;

                // Resolve linked article for richer metadata
                if (item.article?.uid) {
                    try {
                        const client = createClient();
                        const article = await client.getByUID('article_post', item.article.uid, { lang: fullLocale });
                        const articleData = article.data as ArticlePostDocumentData;
                        const articleTitle = articleData.meta_title || asText(articleData.article_title);
                        if (articleTitle) cardTitle = articleTitle;
                        if (articleData.meta_description || articleData.description) {
                            cardDescription = articleData.meta_description || articleData.description || cardDescription;
                        }
                        if (!cardImage) {
                            const articleImage = articleData.meta_image || articleData.article_main_image;
                            cardImage = articleImage ? (asImageSrc(articleImage, { w: 1200, h: 630, fit: 'crop' }) ?? null) : null;
                        }
                    } catch {
                        // Linked article not found — fall back to card data
                    }
                }

                const cardUrl = `${currentUrl}?section=horizontal_scroll&card=${isNaN(cardParamRaw) ? '' : String(cardParamRaw)}`;
                return {
                    title: cardTitle,
                    description: cardDescription,
                    metadataBase: new URL(baseUrl),
                    openGraph: {
                        title: cardTitle,
                        description: cardDescription,
                        url: cardUrl,
                        siteName: 'Cuatro Ciénegas',
                        type: 'article',
                        locale: fullLocale,
                        images: cardImage ? [{ url: cardImage, width: 1200, height: 630, alt: cardTitle }] : [],
                    },
                    twitter: {
                        card: 'summary_large_image',
                        title: cardTitle,
                        description: cardDescription,
                        images: cardImage ? [cardImage] : [],
                    },
                };
            }
        }

        // Article-specific metadata
        if (docType === PrismicDocumentType.ARTICLE_POST) {
            const articleData = pageData as ArticlePostDocumentData;
            const title = articleData.meta_title || asText(articleData.article_title) || 'Cuatro Ciénegas';
            const description = articleData.meta_description || articleData.description || defaultDescription;
            const image = articleData.meta_image || articleData.article_main_image;
            const imageUrl = image ? asImageSrc(image, { w: 1200, h: 630, fit: 'crop' }) : null;

            return {
                title,
                description,
                metadataBase: new URL(baseUrl),
                alternates: {
                    canonical: currentUrl,
                    languages: {
                        'en': createLocalizedUrl(docType, uid, 'en').replace(/^\//, `${baseUrl}/`),
                        'es': createLocalizedUrl(docType, uid, 'es').replace(/^\//, `${baseUrl}/`),
                    }
                },
                openGraph: {
                    title,
                    description,
                    url: currentUrl,
                    siteName: 'Cuatro Ciénegas',
                    type: 'article',
                    locale: fullLocale,
                    ...(articleData.publication_date && {
                        publishedTime: articleData.publication_date,
                    }),
                    ...(articleData.as_told_by && {
                        authors: [articleData.as_told_by],
                    }),
                    images: imageUrl ? [{
                        url: imageUrl,
                        width: 1200,
                        height: 630,
                        alt: title,
                    }] : [],
                },
                twitter: {
                    card: 'summary_large_image',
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
                    }
                }
            };
        }

        // Default metadata for other pages
        const title = pageData.meta_title || 'Cuatro Ciénegas';
        const description = pageData.meta_description || defaultDescription;
        const imageUrl = pageData.meta_image ? asImageSrc(pageData.meta_image, { w: 1200, h: 630, fit: 'crop' }) : null;

        return {
            title,
            description,
            metadataBase: new URL(baseUrl),
            alternates: {
                canonical: currentUrl,
                languages: {
                    'en': createLocalizedUrl(docType, uid, 'en').replace(/^\//, `${baseUrl}/`),
                    'es': createLocalizedUrl(docType, uid, 'es').replace(/^\//, `${baseUrl}/`),
                }
            },
            openGraph: {
                title,
                description,
                url: currentUrl,
                siteName: 'Cuatro Ciénegas',
                type: 'website',
                locale: fullLocale,
                images: imageUrl ? [{
                    url: imageUrl,
                    width: 1200,
                    height: 630,
                    alt: title,
                }] : [],
            },
            twitter: {
                card: 'summary_large_image',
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
                }
            }
        };
    } catch (error) {
        console.error('Failed to generate metadata:', error);
        return {
            title: 'Cuatro Ciénegas',
            description: 'Explore the unique ecosystem of Cuatro Ciénegas, Mexico',
            robots: { index: false, follow: false },
        };
    }
}

export async function generateStaticParams() {
    const client = createClient();
    const results: { lang: string; slug?: string[] }[] = [];

    const fetchPromises = [
        // Home pages (with undefined slug for root route)
        client.getAllByType("home_page", { lang: "*" }).then(pages =>
            pages.map(page => ({
                lang: page.lang.split('-')[0],
                slug: undefined, // This creates the /[lang] route
            }))
        ).catch(error => {
            console.error('Failed to fetch home pages for static params:', error);
            return [];
        }),

        // Article posts with localized paths
        client.getAllByType("article_post", { lang: "*" }).then(pages =>
            pages.map(page => {
                const lang = page.lang.split('-')[0] as SimpleLocale;
                const sectionName = getLocalizedSection('articles', lang);
                return {
                    lang,
                    slug: [sectionName, page.uid || ""],
                };
            })
        ).catch(error => {
            console.error('Failed to fetch article posts for static params:', error);
            return [];
        }),

        // Landing pages and regular pages
        client.getAllByType("page", { lang: "*" }).then(pages =>
            pages.map(page => ({
                lang: page.lang.split('-')[0],
                slug: [page.uid || ""],
            }))
        ).catch(error => {
            console.error('Failed to fetch pages for static params:', error);
            return [];
        }),

        // Map page (single type, so manually add for each language)
        Promise.resolve([
            { lang: 'en', slug: ['map'] },
            { lang: 'es', slug: ['map'] }
        ]),
    ];

    try {
        const allResults = await Promise.all(fetchPromises);
        results.push(...allResults.flat());
    } catch (error) {
        console.error('Error in generateStaticParams:', error);
        // Error in generateStaticParams, continue with existing results
    }
    return results;
}