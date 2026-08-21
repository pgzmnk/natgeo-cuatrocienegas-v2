import { Averia_Serif_Libre, Inter, Poppins } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import { headers } from "next/headers";
import "@/app/globals.css";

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
    src: "../public/fonts/BambiBold-Custom.otf",
    variable: "--font-bamba-bold",
    display: "swap",
});

const boska = localFont({
    src: "../public/fonts/Boska-Variable.woff2",
    variable: "--font-boska",
    display: "swap",
});

const switzer = localFont({
    src: "../public/fonts/Switzer-Variable.woff2",
    variable: "--font-switzer",
    display: "swap",
});

/**
 * Derive the document language from the pathname that `middleware.ts` attaches
 * as `x-pathname`. The `[lang]` layout is nested inside this one, so it cannot
 * set `<html lang>` itself — without this, every /es page was served as
 * `lang="en"` and announced to screen readers in the wrong language.
 */
async function resolveDocumentLang(): Promise<"en" | "es"> {
    const headersList = await headers();
    const pathname =
        headersList.get("x-pathname") || headersList.get("x-invoke-path") || "";
    return pathname.split("/")[1] === "es" ? "es" : "en";
}

export default async function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const lang = await resolveDocumentLang();

    return (
        <html lang={lang} suppressHydrationWarning>
            <head>
                <link rel="icon" href="/favicon.ico" sizes="any" />
            </head>
            <body className={`${averiaSerifLibre.variable} ${bambaBold.variable} ${boska.variable} ${switzer.variable} ${poppins.variable} ${inter.variable}`}>
                <Script
                    src="https://static.cdn.prismic.io/prismic.js?new=true&repo=natgeo-cuatrocienegas"
                    strategy="beforeInteractive"
                />
                {children}
            </body>
        </html>
    );
}
