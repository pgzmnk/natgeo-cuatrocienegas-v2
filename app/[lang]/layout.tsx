import type { Metadata } from "next";
import { Averia_Serif_Libre, Inter, Poppins } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import Script from "next/script";
import "@/app/globals.css";
import { PrismicPreview } from '@prismicio/next'
import SmoothScroller from "@/animations/SmoothScrolling";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { createClient, repositoryName } from "@/prismicio";
import { getFullLocale, SimpleLocale } from "@/i18n";
import { resolveLang } from "@/lib/resolveLang";
import { ViewTransitions } from "next-view-transitions";;

type Params = Promise<{ lang: string }>;

interface LayoutProps {
    children: React.ReactNode;
    params: Params;
}

const averiaSerifLibre = Averia_Serif_Libre({
    variable: "--font-averia-serif-libre",
    subsets: ["latin"],
    weight: ["300", "400", "700"],
});

const poppins = Poppins({
    variable: "--font-poppins",
    subsets: ["latin"],
    weight: ["300", "400", "500", "600", "700"],
});

const inter = Inter({
    variable: "--font-inter",
    subsets: ["latin"],
    weight: ["300", "400", "500", "600", "700"],
});

const bambaBold = localFont({
    src: "../../public/fonts/BambiBold-Custom.otf",
    variable: "--font-bamba-bold",
    display: "swap",
});

const boska = localFont({
    src: "../../public/fonts/Boska-Variable.woff2",
    variable: "--font-boska",
    display: "swap",
});

const switzer = localFont({
    src: "../../public/fonts/Switzer-Variable.woff2",
    variable: "--font-switzer",
    display: "swap",
});

const client = createClient();

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const lang = await resolveLang(params);
    const fullLocale = getFullLocale(lang);

    const baseUrl = "https://www.cuatrocienegas.com";
    const defaultTitle = "Cuatro Ciénegas";
    const defaultDescription = "Cuatro Ciénegas";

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
            images: [
                {
                    url: "/og-cover.webp",
                    width: 1200,
                    height: 630,
                    alt: defaultTitle,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: defaultTitle,
            description: defaultDescription,
            images: ["/og-cover.jpg"],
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
    const isMapPage = pathname === '/en/map' || pathname === '/es/map';
    const isThreePage = pathname === '/en/three' || pathname === '/es/three';
    const isHomePage = pathname === '/en' || pathname === '/es' || pathname === '';

    return (
        <html lang={lang} >
            <ViewTransitions>
                <head>
                    <script async defer src="https://static.cdn.prismic.io/prismic.js?new=true&repo=natgeo-cuatrocienegas"></script>
                </head>
                <body className={`${averiaSerifLibre.variable} ${bambaBold.variable} ${boska.variable} ${switzer.variable} ${poppins.variable} ${inter.variable} ${isHomePage ? 'pt-8 md:pt-10' : ''}`}>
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
                    {settings && !isThreePage && <Navbar settings={settings} />}
                    {children}
                    {!isMapPage && <Footer locale={lang as SimpleLocale} />}
                    {!isMapPage && !isThreePage && <SmoothScroller />}
                    <PrismicPreview repositoryName={repositoryName} />
                </body>
            </ViewTransitions>
        </html>
    );
}
