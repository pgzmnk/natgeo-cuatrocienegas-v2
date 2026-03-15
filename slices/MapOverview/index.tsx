"use client";

import { FC, useRef, useEffect, useCallback } from "react";
import { Content, asLink, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { useRouter } from "next/navigation";
import MapMarkers from "@/components/map/MapMarkers";
import type { LocationData } from "@/components/map/types";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { useLocale } from "@/utils/clientLocaleUtils";
import RichText from "@/components/RichText";
import { useState } from "react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const hasAnimatedRef = useRef(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const router = useRouter();
  const { locale } = useLocale();

  // Enable scroll snapping on the page while this slice is mounted
  useEffect(() => {
    const html = document.documentElement;
    html.style.scrollSnapType = "y mandatory";
    return () => {
      html.style.scrollSnapType = "";
    };
  }, []);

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
      } catch (e) {
        // fail silently — map still renders with default pin
      }
    };
    fetchLocations();
  }, [locale]);

  // Init Mapbox — start at zoom 1, flyTo fires on snap (see ScrollTrigger below)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
      center: CUATRO_CIENEGAS_CENTER,
      zoom: 1,
      scrollZoom: false,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    map.on("load", () => setMapLoaded(true));

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Default red pin when no articles loaded yet
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;
    if (locations.length > 0) return;

    const el = document.createElement("div");
    el.style.width = "16px";
    el.style.height = "16px";
    el.style.borderRadius = "50%";
    el.style.backgroundColor = "#e63030";
    el.style.border = "2px solid white";
    el.style.boxShadow = "0 2px 4px rgba(0,0,0,0.4)";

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

  // Fire both animations once the slice is fully snapped into view
  useGSAP(
    () => {
      if (!textRef.current || !containerRef.current) return;

      const split = new SplitText(textRef.current, { type: "words" });
      gsap.set(split.words, { opacity: 0 });

      const tl = gsap.timeline({ paused: true });
      tl.to(split.words, { opacity: 1, stagger: 0.05, ease: "power2.out", duration: 0.4 });

      ScrollTrigger.create({
        trigger: containerRef.current,
        // "top top" = section top aligns with viewport top
        // which equals fully snapped for a 100vh section
        start: "top top",
        once: true,
        onEnter: () => {
          if (hasAnimatedRef.current) return;
          hasAnimatedRef.current = true;

          tl.play();

          mapRef.current?.flyTo({
            center: CUATRO_CIENEGAS_CENTER,
            zoom: DEFAULT_ZOOM,
            duration: 5000,
            easing: (t) => 1 - Math.pow(1 - t, 3),
          });
        },
      });

      return () => { split.revert(); };
    },
    { scope: containerRef }
  );

  const ctaLink = isFilled.link(slice.primary.cta_link)
    ? asLink(slice.primary.cta_link)
    : null;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="flex flex-row w-full h-screen snap-start"
    >
      {/* Left: Map */}
      <div className="w-1/2 h-full">
        <div ref={mapContainerRef} className="w-full h-full" />
        {mapLoaded && mapRef.current && (
          <MapMarkers
            map={mapRef.current}
            articles={locations}
            selectedLocation={selectedLocation}
            onMarkerClick={handleMarkerClick}
          />
        )}
      </div>

      {/* Right: Text */}
      <div className="w-1/2 h-full bg-black text-white flex flex-col justify-center px-16 py-24">
        <div ref={textRef}>
          {isFilled.richText(slice.primary.heading) && (
            <div className="mb-6">
              <RichText
                field={slice.primary.heading}
                config={{
                  textColor: "var(--color-white)",
                  animated: false,
                  maxWidth: "100%",
                  headingFont: "bamba",
                  bodyFont: "averia",
                }}
              />
            </div>
          )}
          {isFilled.richText(slice.primary.body) && (
            <div className="mb-8">
              <RichText
                field={slice.primary.body}
                config={{
                  textColor: "var(--color-white)",
                  animated: false,
                  maxWidth: "100%",
                  headingFont: "bamba",
                  bodyFont: "averia",
                }}
              />
            </div>
          )}
          {slice.primary.cta_label && ctaLink && (
            <a
              href={ctaLink}
              className="inline-block px-6 py-3 border border-current text-sm font-medium tracking-wide uppercase transition-colors hover:bg-white hover:text-black"
              style={{ color: "var(--color-turquoise, #0dcdc8)" }}
            >
              {slice.primary.cta_label}
            </a>
          )}
        </div>
      </div>
    </section>
  );
};

export default MapOverview;
