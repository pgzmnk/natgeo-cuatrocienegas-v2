"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import * as prismic from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicRichText } from "@prismicio/react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import MapMarkers from "@/components/map/MapMarkers";
import type { LocationData } from "@/components/map/types";
import { getFullLocale, getSimpleLocale, type SimpleLocale } from "@/i18n";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);

// Local type definitions since this slice isn't yet in prismicio-types.d.ts
export type MapOverviewSliceDefaultPrimary = {
    heading: prismic.RichTextField;
    body: prismic.RichTextField;
    cta_label: prismic.KeyTextField;
    cta_link: prismic.LinkField;
    [key: string]: prismic.AnySlicePrimaryField;
};

export type MapOverviewSliceDefault = prismic.SharedSliceVariation<
    "default",
    MapOverviewSliceDefaultPrimary,
    Record<string, prismic.AnyRegularField>
>;

export type MapOverviewSlice = prismic.SharedSlice<
    "map_overview",
    MapOverviewSliceDefault
>;

export type MapOverviewProps = SliceComponentProps<MapOverviewSlice>;

// Default center: Cuatro Ciénegas
const DEFAULT_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const RED_PIN_COORDS: [number, number] = [-102.0857609, 26.9842547];

const MapOverview: React.FC<MapOverviewProps> = ({ slice }) => {
    const router = useRouter();
    const pathname = usePathname();
    const containerRef = useRef<HTMLDivElement>(null);
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<mapboxgl.Map | null>(null);
    const redPinRef = useRef<mapboxgl.Marker | null>(null);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [locations, setLocations] = useState<LocationData[]>([]);

    // Derive locale from pathname (e.g. /en/... or /es/...)
    const lang: SimpleLocale = React.useMemo(() => {
        const parts = pathname.split("/").filter(Boolean);
        const segment = parts[0] || "en";
        return getSimpleLocale(getFullLocale(segment as SimpleLocale));
    }, [pathname]);

    // Fetch article locations client-side
    useEffect(() => {
        let cancelled = false;
        const fetchLocations = async () => {
            try {
                const { createClient } = await import("@/prismicio");
                const { articlesToLocations } = await import("@/utils/articleToLocation");
                const client = createClient();
                const fullLocale = getFullLocale(lang);
                const articles = await client.getAllByType("article_post", {
                    lang: fullLocale,
                    orderings: { field: "my.article_post.idx", direction: "asc" },
                });
                if (!cancelled) {
                    setLocations(articlesToLocations(articles, lang));
                }
            } catch (error) {
                console.error("[MapOverview] Failed to fetch articles:", error);
            }
        };
        fetchLocations();
        return () => { cancelled = true; };
    }, [lang]);

    // Mapbox init
    useEffect(() => {
        if (!mapContainerRef.current) return;
        if (mapRef.current) return;

        mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: "mapbox://styles/mapbox/dark-v11",
            center: DEFAULT_CENTER,
            zoom: DEFAULT_ZOOM,
            scrollZoom: false,
        });

        map.addControl(new mapboxgl.NavigationControl(), "top-right");

        // Red pin placeholder while article markers load
        const redPinEl = document.createElement("div");
        redPinEl.style.width = "20px";
        redPinEl.style.height = "20px";
        redPinEl.style.borderRadius = "50%";
        redPinEl.style.backgroundColor = "#FF0000";
        redPinEl.style.border = "2px solid #ffffff";
        redPinEl.style.boxShadow = "0 2px 6px rgba(0,0,0,0.5)";

        redPinRef.current = new mapboxgl.Marker({ element: redPinEl })
            .setLngLat(RED_PIN_COORDS)
            .addTo(map);

        map.on("load", () => {
            setMapLoaded(true);
        });

        mapRef.current = map;

        return () => {
            if (redPinRef.current) {
                redPinRef.current.remove();
                redPinRef.current = null;
            }
            map.remove();
            mapRef.current = null;
        };
    }, []);

    // Remove red pin once real article markers are available
    useEffect(() => {
        if (mapLoaded && locations.length > 0 && redPinRef.current) {
            redPinRef.current.remove();
            redPinRef.current = null;
        }
    }, [mapLoaded, locations]);

    const handleMarkerClick = useCallback(
        (location: LocationData) => {
            router.push(location.url);
        },
        [router]
    );

    // Resolve CTA href
    const ctaHref =
        prismic.isFilled.link(slice.primary.cta_link) &&
        "url" in slice.primary.cta_link
            ? (slice.primary.cta_link as { url: string }).url
            : `/${lang}/map`;

    // Word-by-word text reveal scrubbed to scroll
    useGSAP(
        () => {
            if (!textRef.current || !containerRef.current) return;

            const split = new SplitText(textRef.current, { type: "words" });
            gsap.set(split.words, { opacity: 0 });

            const st = ScrollTrigger.create({
                trigger: containerRef.current,
                start: "top center",
                end: "bottom center",
                scrub: 1,
                animation: gsap.to(split.words, {
                    opacity: 1,
                    stagger: 0.05,
                    ease: "none",
                }),
            });

            return () => {
                st.kill();
                split.revert();
            };
        },
        { scope: containerRef }
    );

    const primary = slice.primary;

    return (
        <section
            data-slice-type={slice.slice_type}
            data-slice-variation={slice.variation}
        >
            <div
                ref={containerRef}
                className="flex flex-row w-full min-h-screen"
            >
                {/* LEFT: Map panel — sticky so it stays visible while right panel scrolls */}
                <div className="w-1/2 h-screen sticky top-0 overflow-hidden">
                    <div ref={mapContainerRef} className="w-full h-full" />
                    {mapLoaded && mapRef.current && (
                        <MapMarkers
                            map={mapRef.current}
                            articles={locations}
                            selectedLocation={null}
                            onMarkerClick={handleMarkerClick}
                        />
                    )}
                </div>

                {/* RIGHT: Scroll-animated text panel */}
                <div className="w-1/2 bg-black text-white flex flex-col justify-center px-16 py-24">
                    {/* textRef wraps both heading and body so all words participate in the scroll reveal */}
                    <div ref={textRef}>
                        {prismic.isFilled.richText(primary.heading) && (
                            <h2 className="text-heading text-white mb-8">
                                <PrismicRichText
                                    field={primary.heading}
                                    components={{
                                        heading1: ({ children }) => <>{children}</>,
                                        heading2: ({ children }) => <>{children}</>,
                                        heading3: ({ children }) => <>{children}</>,
                                    }}
                                />
                            </h2>
                        )}

                        {prismic.isFilled.richText(primary.body) && (
                            <div className="text-body text-white mb-10">
                                <PrismicRichText
                                    field={primary.body}
                                    components={{
                                        paragraph: ({ children }) => (
                                            <p className="mb-4">{children}</p>
                                        ),
                                    }}
                                />
                            </div>
                        )}
                    </div>

                    {primary.cta_label && (
                        <a
                            href={ctaHref}
                            className="inline-block px-8 py-4 border border-turquoise text-turquoise hover:bg-turquoise hover:text-black transition-colors duration-200 self-start"
                            style={{ textDecoration: "none" }}
                        >
                            {primary.cta_label}
                        </a>
                    )}
                </div>
            </div>
        </section>
    );
};

export default MapOverview;
