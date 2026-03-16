"use client";

import { FC, useRef, useState, useEffect } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
// import { useGSAP } from "@gsap/react";
// import { gsap } from "gsap";
// import { ScrollTrigger } from "gsap/ScrollTrigger";
// import { SplitText } from "gsap/SplitText";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import { useLocale } from "@/utils/clientLocaleUtils";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import type { LocationData } from "@/components/map/types";
import RichText from "@/components/RichText";

// if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);

// Compile-time only type alias — no runtime import of mapbox-gl
type MapboxModule = Awaited<typeof import("mapbox-gl")>["default"];

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
// const DEFAULT_ZOOM = 10;  // re-enable with GSAP zoom animation
const START_ZOOM = 1;

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number | string, options?: Record<string, unknown>) => void };
}

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  // const headingRef = useRef<HTMLDivElement>(null);  // re-enable with GSAP
  // const bodyRef = useRef<HTMLDivElement>(null);     // re-enable with GSAP
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const mapboxRef = useRef<MapboxModule | null>(null);
  // const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  // const zoomProxy = useRef({ value: START_ZOOM });

  const [locations, setLocations] = useState<LocationData[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [markersVisible, setMarkersVisible] = useState(false);  // toggled by GSAP zoom when re-enabled
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

  const { locale } = useLocale();
  const router = useRouter();

  // Effect 1: Fetch article locations client-side
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const client = createClient();
        const fullLocale = getFullLocale(locale);
        const articles = await client.getAllByType("article_post", {
          lang: fullLocale,
          orderings: { field: "my.article_post.idx", direction: "asc" },
        });
        setLocations(articlesToLocations(articles, getSimpleLocale(fullLocale)));
      } catch {
        // fail silently — map still renders
      }
    };
    fetchLocations();
  }, [locale]);

  // Effect 2: Init Mapbox only when the section scrolls near the viewport
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || mapRef.current) return;

        observer.disconnect();

        // Dynamic import — keeps mapbox-gl out of the SSR bundle entirely,
        // same pattern as Sequence which never imports browser-only libs at module level.
        const [mapboxgl] = await Promise.all([
          import("mapbox-gl").then((m) => m.default),
          import("mapbox-gl/dist/mapbox-gl.css" as string),
        ]) as [MapboxModule, unknown];

        mapboxRef.current = mapboxgl;
        mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

        try {
          const map = new mapboxgl.Map({
            container,
            style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
            center: CUATRO_CIENEGAS_CENTER,
            zoom: START_ZOOM,
            scrollZoom: false,
            attributionControl: false,
          });

          map.on("load", () => {
            // Hide star/sky/atmosphere layers that appear at low zooms
            ["star", "sky", "atmosphere"].forEach((layer) => {
              try {
                if (map.getLayer(layer)) {
                  map.setLayoutProperty(layer, "visibility", "none");
                }
              } catch {
                // layer may not exist in this style
              }
            });

            // Add markers once map style is loaded
            const locs = locationsRef.current;
            if (locs.length === 0) {
              addDefaultPin(mapboxgl, map);
            } else {
              addArticleMarkers(mapboxgl, map, locs);
            }
          });

          mapRef.current = map;
        } catch {
          // fail silently — crash is not acceptable, map not rendering is
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      mapboxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep a stable ref to locations so the IntersectionObserver callback can read latest value
  const locationsRef = useRef<LocationData[]>([]);
  useEffect(() => {
    locationsRef.current = locations;
  }, [locations]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const addDefaultPin = (mapboxgl: MapboxModule, map: any) => {
    const el = document.createElement("div");
    el.style.cssText = "width:16px;height:16px;background:#FF0000;border-radius:50%;display:none;";
    new mapboxgl.Marker({ element: el }).setLngLat(CUATRO_CIENEGAS_CENTER).addTo(map);
  };

  const addArticleMarkers = (
    mapboxgl: MapboxModule,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    map: any,
    locs: LocationData[]
  ) => {
    locs.forEach((loc) => {
      if (!loc.enabled) return;
      const el = document.createElement("div");
      el.style.cssText =
        "width:16px;height:16px;background:#FF0000;border-radius:50%;cursor:pointer;display:none;";
      new mapboxgl.Marker({ element: el }).setLngLat(loc.coordinates).addTo(map);
      el.addEventListener("click", () => {
        setSelectedLocation(loc);
        router.push(loc.url);
      });
    });
  };

  // Effect 3: Add/refresh article markers when locations arrive after map is already loaded
  useEffect(() => {
    if (!mapRef.current || !mapboxRef.current || locations.length === 0) return;
    const map = mapRef.current;
    if (!map.isStyleLoaded()) return;
    addArticleMarkers(mapboxRef.current, map, locations);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations]);

  // Effect 4: Sync marker visibility
  useEffect(() => {
    if (!mapRef.current) return;
    const markerEls = (mapRef.current.getContainer() as HTMLElement | null)
      ?.querySelectorAll("[style*='border-radius:50%']") as NodeListOf<HTMLElement> | undefined;
    markerEls?.forEach((el) => {
      el.style.display = markersVisible ? "" : "none";
    });
  }, [markersVisible]);

  // TODO: re-enable GSAP scroll animation once slice renders without errors
  // useGSAP(
  //   () => {
  //     if (!containerRef.current) return;
  //     const zoomTween = gsap.to(zoomProxy.current, { ... });
  //     const st = ScrollTrigger.create({ trigger: containerRef.current, pin: true, end: "+=600%", ... });
  //     scrollTriggerRef.current = st;
  //     // SplitText heading + body reveals ...
  //   },
  //   { scope: containerRef }
  // );

  const handleExplore = () => {
    router.push(`/${locale}/map`);
  };

  const handleHistory = () => {
    // TODO: scroll to scrollTriggerRef.current?.end once GSAP is re-enabled
    if (typeof window === "undefined") return;
    const win = window as unknown as WindowWithLenis;
    if (win.lenis) {
      win.lenis.scrollTo("bottom");
    } else {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
  };

  // Suppress unused warning — selectedLocation used by marker click handler
  void selectedLocation;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative flex flex-col md:flex-row min-h-[200vh] overflow-hidden"
    >
      {/* Map panel — top on mobile, sticky left on desktop */}
      <div className="w-full h-[50vh] md:w-1/2 md:h-screen md:sticky md:top-0 shrink-0">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Text panel — below on mobile, scrolling right on desktop */}
      <div className="w-full md:w-1/2 bg-black text-white flex flex-col justify-center px-8 md:px-16 py-16 md:py-24 min-h-screen">
        {isFilled.richText(slice.primary.heading) && (
          <div className="text-heading mb-8">{/* ref={headingRef} — re-enable with GSAP */}
            <RichText
              field={slice.primary.heading}
              config={{
                textColor: "var(--color-pink)",
                animated: false,
                maxWidth: "100%",
                headingFont: "bamba",
                bodyFont: "averia",
                sizeMode: "display",
              }}
            />
          </div>
        )}

        {isFilled.richText(slice.primary.body) && (
          <div className="text-body mb-12">{/* ref={bodyRef} — re-enable with GSAP */}
            <RichText
              field={slice.primary.body}
              config={{
                textColor: "var(--color-pink)",
                animated: false,
                maxWidth: "100%",
                headingFont: "bamba",
                bodyFont: "averia",
                sizeMode: "display",
              }}
            />
          </div>
        )}

        {/* CTA button — static, always visible, NOT animated */}
        {slice.primary.cta_label && isFilled.link(slice.primary.cta_link) && (
          <div className="mb-8">
            <a
              href={(slice.primary.cta_link as { url?: string }).url || "#"}
              className="font-bamba-bold inline-block px-8 py-4 border border-white text-white hover:bg-white hover:text-black transition-colors duration-200"
            >
              {slice.primary.cta_label}
            </a>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-4">
          {/* Explore — routes to /map */}
          <button
            onClick={handleExplore}
            aria-label="Explore the map"
            className="font-bamba-bold rounded-full w-16 h-16 flex items-center justify-center shrink-0"
            style={{ backgroundColor: "#FFCC00", color: "#000" }}
          >
            <Icon icon="material-symbols:map" width={24} />
          </button>

          {/* History — scrolls past pinned section */}
          <button
            onClick={handleHistory}
            aria-label="Continue scrolling"
            className="font-bamba-bold rounded-full w-16 h-16 flex items-center justify-center shrink-0 border-2"
            style={{ backgroundColor: "#000", borderColor: "#FFCC00", color: "#FFCC00" }}
          >
            <Icon icon="guidance:down-arrow" width={24} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;
