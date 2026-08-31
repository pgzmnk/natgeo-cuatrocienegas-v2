import type { Metadata } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { PrismicPreview } from '@prismicio/next'
import SmoothScroller from "@/animations/SmoothScrolling";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { createClient, repositoryName } from "@/prismicio";
import { getFullLocale, SimpleLocale } from "@/i18n";
import { resolveLang } from "@/lib/resolveLang";
import { ViewTransitions } from "next-view-transitions";
import { organizationJsonLd, websiteJsonLd } from "@/lib/jsonLd";
import { isMapPathname } from '@/lib/mapRoute';
import GsapConfig from '@/animations/GsapConfig';
import ScrollAnchor from '@/animations/ScrollAnchor';

type Params = Promise<{ lang: string }>;

interface LayoutProps {
    children: React.ReactNode;
    params: Params;
}

const client = createClient();

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const lang = await resolveLang(params);
    const fullLocale = getFullLocale(lang);

    const baseUrl = "https://cienegas.org";
    const defaultTitle = "Cuatro Ciénegas";
    const defaultDescription = "Explore the unique ecosystem of Cuatro Ciénegas, Mexico";

    const defaultMetadata: Metadata = {
        title: {
            default: defaultTitle,
            template: `%s | ${defaultTitle}`,
        },
        description: defaultDescription,
        metadataBase: new URL(baseUrl),
        alternates: {
            canonical: baseUrl,
            languages: {
                'en': `${baseUrl}/en`,
                'es': `${baseUrl}/es`,
            }
        },
        openGraph: {
            title: defaultTitle,
            description: defaultDescription,
            url: baseUrl,
            siteName: defaultTitle,
            type: "website",
            locale: fullLocale,
        },
        twitter: {
            card: "summary_large_image",
            title: defaultTitle,
            description: defaultDescription,
            creator: "@cuatrocienegas",
        },
        robots: {
            index: true,
            follow: true,
        }
    };

    try {
        const settings = await client.getSingle("settings", { lang: fullLocale });

        if (settings?.data.favicon_light?.url || settings?.data.favicon_dark?.url) {
            defaultMetadata.icons = [
                ...(settings.data.favicon_light?.url
                    ? [{ media: '(prefers-color-scheme: light)', url: settings.data.favicon_light.url }]
                    : []),
                ...(settings.data.favicon_dark?.url
                    ? [{ media: '(prefers-color-scheme: dark)', url: settings.data.favicon_dark.url }]
                    : []),
            ];
        }

        return defaultMetadata;
    } catch (error) {
        console.error('Failed to fetch settings for metadata:', error);
        return defaultMetadata;
    }
}

export default async function LangLayout({ children, params }: LayoutProps) {
    const lang = await resolveLang(params);
    const fullLocale = getFullLocale(lang);

    let settings = null;
    try {
        settings = await client.getSingle("settings", { lang: fullLocale });
    } catch (error) {
        console.error('Failed to fetch settings for layout:', error);
        // Settings failed to load, continue without them
    }

    // Check if current page is a map, three page, or home page
    const headersList = await headers();
    const pathname = headersList.get('x-pathname') || headersList.get('x-invoke-path') || '';
    const isMapPage = isMapPathname(pathname);
    const isThreePage = pathname === '/en/three' || pathname === '/es/three';
    const isHomePage = pathname === '/en' || pathname === '/es' || pathname === '';
    const isDemoPage = /^\/(en|es)\/demo(?:\/|$)/.test(pathname);

    return (
        <ViewTransitions>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
            />
            {/* Google Analytics */}
            <Script
                src="https://www.googletagmanager.com/gtag/js?id=G-H74H8NMD3S"
                strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
                {`
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){dataLayer.push(arguments);}
                    gtag('js', new Date());
                    gtag('config', 'G-H74H8NMD3S');
                `}
            </Script>
            <div className={isHomePage ? 'pt-8 md:pt-10' : ''}>
                {settings && !isThreePage && <Navbar settings={settings} />}
                {children}
                {!isMapPage && !isHomePage && !isDemoPage && <Footer locale={lang as SimpleLocale} />}
                {!isMapPage && !isThreePage && <SmoothScroller />}
                {!isThreePage && <GsapConfig />}
                {!isThreePage && <ScrollAnchor />}
                <PrismicPreview repositoryName={repositoryName} />
            </div>
        </ViewTransitions>
    );
}
