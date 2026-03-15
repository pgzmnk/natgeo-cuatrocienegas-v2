"use client";

import { FC, useRef, useEffect, useState, useCallback } from "react";
import { Content, asLink, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import MapMarkers from "@/components/map/MapMarkers";
import type { LocationData } from "@/components/map/types";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { useLocale } from "@/utils/clientLocaleUtils";
import RichText from "@/components/RichText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const START_ZOOM = 1;

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersShownRef = useRef(false);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [markersVisible, setMarkersVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const { locale } = useLocale();

  // Delay GSAP/ScrollTrigger init until after React finishes hydrating.
  // Without this, useGSAP (useLayoutEffect) fires during hydration and
  // GSAP's pin spacer shifts the DOM, breaking hydration of subsequent slices.
  useEffect(() => setMounted(true), []);

  // Fetch article locations
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const client = createClient();
        const fullLocale = getFullLocale(locale);
        const articles = await client.getAllByType("article_post", {
          lang: fullLocale,
          orderings: { field: "my.article_post.idx", direction: "asc" },
        });
        const locs = articlesToLocations(articles, getSimpleLocale(fullLocale));
        setLocations(locs);
      } catch {
        // fail silently — map still renders with default pin
      }
    };
    fetchLocations();
  }, [locale]);

  // Init Mapbox — no NavigationControl, no flyTo (zoom driven by scroll)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
      center: CUATRO_CIENEGAS_CENTER,
      zoom: START_ZOOM,
      scrollZoom: false,
    });

    map.on("load", () => {
      // Hide star/sky layers present in the custom style at low zooms
      map.getStyle().layers.forEach((layer) => {
        if (/star|sky|atmosphere/i.test(layer.id)) {
          map.setLayoutProperty(layer.id, "visibility", "none");
        }
      });
      setMapLoaded(true);
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Default red pin while article locations are loading
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    if (locations.length > 0) return;

    const el = document.createElement("div");
    el.style.cssText =
      "width:16px;height:16px;border-radius:50%;background:#e63030;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,.4)";

    const marker = new mapboxgl.Marker({ element: el })
      .setLngLat(CUATRO_CIENEGAS_CENTER)
      .addTo(mapRef.current);

    return () => { marker.remove(); };
  }, [mapLoaded, locations.length]);

  const handleMarkerClick = useCallback(
    (location: LocationData) => {
      setSelectedLocation(location);
      router.push(location.url);
    },
    [router]
  );

  const handleExplore = useCallback(() => {
    router.push(`/${locale}/map`);
  }, [router, locale]);

  const handleHistory = useCallback(() => {
    const end = scrollTriggerRef.current?.end ?? 0;
    const lenis = (window as unknown as { lenis?: { scrollTo: (target: number) => void } }).lenis;
    if (lenis) {
      lenis.scrollTo(end);
    } else {
      window.scrollTo({ top: end, behavior: "smooth" });
    }
  }, []);

  // Scroll-driven zoom + text reveal
  // ScrollTrigger pins the section and uses scroll progress (0→1) to:
  //   - setZoom from START_ZOOM (1) to DEFAULT_ZOOM (10)
  //   - reveal words one by one
  //   - show markers only once zoom reaches DEFAULT_ZOOM
  useGSAP(
    () => {
      if (!mounted || !textRef.current || !containerRef.current) return;

      const split = new SplitText(textRef.current, { type: "words" });
      gsap.set(split.words, { opacity: 0 });

      // Proxy object whose value GSAP tweens; onUpdate drives the map
      const zoomProxy = { value: START_ZOOM };

      const tl = gsap.timeline();

      // Track 1: zoom 1 → 10
      tl.to(
        zoomProxy,
        {
          value: DEFAULT_ZOOM,
          ease: "none",
          onUpdate() {
            mapRef.current?.jumpTo({ zoom: zoomProxy.value, center: CUATRO_CIENEGAS_CENTER });

            // Reveal markers only at the very end
            if (zoomProxy.value >= DEFAULT_ZOOM - 0.3 && !markersShownRef.current) {
              markersShownRef.current = true;
              setMarkersVisible(true);
            }
          },
        },
        0
      );

      // Track 2: words reveal in sync with zoom
      tl.to(
        split.words,
        { opacity: 1, stagger: 0.08, ease: "none" },
        0
      );

      scrollTriggerRef.current = ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "+=600%",
        pin: true,
        scrub: 1,
        animation: tl,
      });

      return () => { split.revert(); };
    },
    { scope: containerRef, dependencies: [mounted] }
  );

  const ctaLink = isFilled.link(slice.primary.cta_link)
    ? asLink(slice.primary.cta_link)
    : null;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative w-full h-screen"
    >
      {/* Map — full screen on mobile, left half on desktop */}
      <div className="absolute inset-0 md:relative md:inset-auto md:float-left md:w-1/2 md:h-full">
        <div ref={mapContainerRef} className="w-full h-full" />
        {mapLoaded && mapRef.current && markersVisible && (
          <MapMarkers
            map={mapRef.current}
            articles={locations}
            selectedLocation={selectedLocation}
            onMarkerClick={handleMarkerClick}
          />
        )}
      </div>

      {/* Text — bottom overlay on mobile, right half on desktop */}
      <div className="absolute bottom-0 left-0 right-0 md:absolute md:inset-y-0 md:right-0 md:left-1/2 bg-black/80 md:bg-black flex flex-col justify-end md:justify-center px-6 md:px-16 py-8 md:py-24">
        <div ref={textRef}>
          {isFilled.richText(slice.primary.heading) && (
            <div className="mb-6">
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
            <div className="mb-8">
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
          {slice.primary.cta_label && ctaLink && (
            <a
              href={ctaLink}
              className="inline-block px-6 py-3 border border-current text-sm font-medium tracking-wide uppercase transition-colors"
              style={{ color: "var(--color-pink)" }}
            >
              {slice.primary.cta_label}
            </a>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-4 mt-8">
            {/* Explore — round NatGeo yellow */}
            <button
              onClick={handleExplore}
              className="font-bamba-bold flex items-center gap-2 rounded-full px-6 py-3 text-sm tracking-wide uppercase transition-opacity hover:opacity-80"
              style={{ backgroundColor: "#FFCC00", color: "#000" }}
            >
              <Icon icon="material-symbols:map" width={18} height={18} />
              Explore
            </button>

            {/* History — black with yellow border */}
            <button
              onClick={handleHistory}
              className="font-bamba-bold flex items-center gap-2 rounded-full px-6 py-3 text-sm tracking-wide uppercase border-2 transition-opacity hover:opacity-80"
              style={{ backgroundColor: "#000", color: "#FFCC00", borderColor: "#FFCC00" }}
            >
              History
              <Icon icon="guidance:down-arrow" width={18} height={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;
