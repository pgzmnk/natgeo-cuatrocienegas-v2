"use client";

import { FC, useRef, useEffect, useState, useCallback } from "react";
import { Content, asLink, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import type MapboxGL from "mapbox-gl";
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
import useHydrationReady from "@/hooks/useHydrationReady";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

type MapboxModule = typeof MapboxGL;

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const START_ZOOM = 1;

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<InstanceType<MapboxModule["Map"]> | null>(null);
  const mapboxRef = useRef<MapboxModule | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [markersVisible, setMarkersVisible] = useState(false);
  const router = useRouter();
  const { locale } = useLocale();

  // useHydrationReady defers via useEffect + rAF + timeout, so useGSAP's
  // useLayoutEffect never fires during React's hydration commit phase.
  // The simpler `mounted` flag wasn't enough — useLayoutEffect still registered
  // and ran synchronously during hydration, stalling subsequent slices.
  const ready = useHydrationReady();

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

  // Init Mapbox only when the section scrolls near the viewport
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
          import("mapbox-gl").then(m => m.default),
          import("mapbox-gl/dist/mapbox-gl.css"),
        ]) as [MapboxModule, unknown];

        mapboxRef.current = mapboxgl;
        mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

        const map = new mapboxgl.Map({
          container,
          style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
          center: CUATRO_CIENEGAS_CENTER,
          zoom: START_ZOOM,
          scrollZoom: false,
        });

        map.on("load", () => {
          map.getStyle().layers.forEach((layer) => {
            if (/star|sky|atmosphere/i.test(layer.id)) {
              map.setLayoutProperty(layer.id, "visibility", "none");
            }
          });
          setMapLoaded(true);
        });

        mapRef.current = map;
      },
      { rootMargin: "200px" } // start loading 200px before it enters the viewport
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Red center marker — visible when zoomed out, hidden when article markers appear
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !mapboxRef.current) return;
    if (markersVisible) return;

    const el = document.createElement("div");
    el.style.cssText =
      "width:16px;height:16px;border-radius:50%;background:#e63030;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,.4)";

    const marker = new mapboxRef.current.Marker({ element: el })
      .setLngLat(CUATRO_CIENEGAS_CENTER)
      .addTo(mapRef.current);

    return () => { marker.remove(); };
  }, [mapLoaded, markersVisible]);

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
      if (!ready || !textRef.current || !containerRef.current) return;

      const split = new SplitText(textRef.current, { type: "words" });

      // Resolve CSS variable to an actual color so GSAP can interpolate
      const pink = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-pink").trim() || "#FFE8E8";

      // Start words as dim/dark — visible as ghost text, animate to full color word-by-word
      gsap.set(split.words, { color: "rgba(255,232,232,0.12)" });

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
            // Toggle article markers based on zoom — reversible on scroll-up
            setMarkersVisible(zoomProxy.value >= DEFAULT_ZOOM - 0.3);
          },
        },
        0
      );

      // Track 2: words light up one-by-one in sync with zoom, reverse on scroll-up
      tl.to(
        split.words,
        { color: pink, stagger: 0.15, ease: "none" },
        0
      );

      scrollTriggerRef.current = ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "+=600%",
        pin: true,
        scrub: 1,
        animation: tl,
        // Once scroll completes, slide the section up out of view as next slice rolls in
        onLeave: () => {
          gsap.to(containerRef.current, { yPercent: -100, duration: 0.6, ease: "power2.inOut" });
        },
        onEnterBack: () => {
          gsap.to(containerRef.current, { yPercent: 0, duration: 0.6, ease: "power2.inOut" });
        },
      });

      return () => { split.revert(); };
    },
    { scope: containerRef, dependencies: [ready] }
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
        {/* textRef only wraps animatable content — buttons must stay outside so SplitText doesn't hide them */}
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
        </div>

        {slice.primary.cta_label && ctaLink && (
          <a
            href={ctaLink}
            className="inline-block px-6 py-3 border border-current text-sm font-medium tracking-wide uppercase transition-colors mb-6"
            style={{ color: "var(--color-pink)" }}
          >
            {slice.primary.cta_label}
          </a>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-4 mt-2">
          <button
            onClick={handleExplore}
            className="font-bamba-bold flex items-center gap-2 rounded-full px-6 py-3 text-sm tracking-wide uppercase transition-opacity hover:opacity-80"
            style={{ backgroundColor: "var(--color-yellow)", color: "#000" }}
          >
            <Icon icon="material-symbols:map" width={18} height={18} />
            Explore
          </button>

          <button
            onClick={handleHistory}
            className="font-bamba-bold flex items-center gap-2 rounded-full px-6 py-3 text-sm tracking-wide uppercase border-2 transition-opacity hover:opacity-80"
            style={{ backgroundColor: "#000", color: "var(--color-yellow)", borderColor: "var(--color-yellow)" }}
          >
            History
            <Icon icon="guidance:down-arrow" width={18} height={18} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;
