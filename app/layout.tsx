import { Averia_Serif_Libre, Inter, Poppins } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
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

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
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
