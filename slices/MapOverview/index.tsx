"use client";

import { FC, useRef, useState, useEffect } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import { useLocale } from "@/utils/clientLocaleUtils";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import type { LocationData } from "@/components/map/types";
import RichText from "@/components/RichText";
// Type-only import — no runtime cost, safe for SSR
import type mapboxgl from "mapbox-gl";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.0857609, 26.9842547];
const DEFAULT_ZOOM = 10;
const START_ZOOM = 1;

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number | string, options?: Record<string, unknown>) => void };
}

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const zoomProxy = useRef({ value: START_ZOOM });

  // Store the mapboxgl namespace after dynamic import
  const [MapboxGL, setMapboxGL] = useState<typeof mapboxgl | null>(null);
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [markersVisible, setMarkersVisible] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

  const { locale } = useLocale();
  const router = useRouter();

  // Effect 1: Load MapboxGL dynamically — never at module level
  useEffect(() => {
    import("mapbox-gl").then((m) => {
      m.default.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;
      setMapboxGL(m.default as typeof mapboxgl);
    });
  }, []);

  // Effect 2: Fetch article locations client-side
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

  // Effect 3: Mapbox map initialization — gated on MapboxGL state
  useEffect(() => {
    if (!MapboxGL || !mapContainerRef.current) return;

    let map: mapboxgl.Map | null = null;

    try {
      map = new MapboxGL.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
        center: CUATRO_CIENEGAS_CENTER,
        zoom: START_ZOOM,
        scrollZoom: false,
        attributionControl: false,
      });

      map.on("load", () => {
        if (!map) return;
        // Hide star/sky/atmosphere layers that appear at low zooms
        ["star", "sky", "atmosphere"].forEach((layer) => {
          try {
            if (map!.getLayer(layer)) {
              map!.setLayoutProperty(layer, "visibility", "none");
            }
          } catch {
            // layer may not exist in this style
          }
        });
      });

      mapRef.current = map;
    } catch {
      // fail silently — crash is not acceptable, map not rendering is
    }

    return () => {
      mapRef.current = null;
      map?.remove();
    };
  }, [MapboxGL]);

  // Effect 4: Add article markers when locations and map are ready
  useEffect(() => {
    if (!MapboxGL || !mapRef.current) return;
    const map = mapRef.current;
    const markers: mapboxgl.Marker[] = [];

    const addMarkers = () => {
      if (locations.length === 0) {
        // Default pin at center while locations are loading
        const el = document.createElement("div");
        el.style.cssText =
          "width:16px;height:16px;background:#FF0000;border-radius:50%;display:none;";
        const m = new MapboxGL.Marker({ element: el })
          .setLngLat(CUATRO_CIENEGAS_CENTER)
          .addTo(map);
        markers.push(m);
      } else {
        locations.forEach((loc) => {
          if (!loc.enabled) return;
          const el = document.createElement("div");
          el.style.cssText =
            "width:16px;height:16px;background:#FF0000;border-radius:50%;cursor:pointer;display:none;";
          const m = new MapboxGL.Marker({ element: el })
            .setLngLat(loc.coordinates)
            .addTo(map);
          el.addEventListener("click", () => {
            setSelectedLocation(loc);
            router.push(loc.url);
          });
          markers.push(m);
        });
      }

      // Sync visibility with current markersVisible state
      markers.forEach((m) => {
        m.getElement().style.display = markersVisible ? "" : "none";
      });
    };

    if (map.isStyleLoaded()) {
      addMarkers();
    } else {
      map.once("load", addMarkers);
    }

    return () => {
      markers.forEach((m) => m.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MapboxGL, locations]);

  // Effect 5: Sync marker visibility
  useEffect(() => {
    if (!mapRef.current) return;
    const markerEls = mapRef.current
      .getContainer()
      ?.querySelectorAll<HTMLElement>("[style*='border-radius:50%']");
    markerEls?.forEach((el) => {
      el.style.display = markersVisible ? "" : "none";
    });
  }, [markersVisible]);

  // GSAP scroll animation — completely independent of Mapbox init
  useGSAP(
    () => {
      if (!containerRef.current) return;

      // Zoom proxy animation — pins the section for 600% scroll travel
      const zoomTween = gsap.to(zoomProxy.current, {
        value: DEFAULT_ZOOM,
        ease: "none",
        onUpdate: () => {
          if (mapRef.current) {
            mapRef.current.jumpTo({
              center: CUATRO_CIENEGAS_CENTER,
              zoom: zoomProxy.current.value,
            });
          }
          if (zoomProxy.current.value >= DEFAULT_ZOOM - 0.3) {
            setMarkersVisible(true);
          }
        },
      });

      const st = ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "+=600%",
        pin: true,
        scrub: 1,
        animation: zoomTween,
      });
      scrollTriggerRef.current = st;

      // Heading text reveal — scrubbed, heading reveals first
      if (headingRef.current) {
        const headingSplit = new SplitText(headingRef.current, { type: "lines" });
        headingSplit.lines.forEach((line) => {
          const wrapper = document.createElement("div");
          wrapper.style.overflow = "hidden";
          line.parentNode!.insertBefore(wrapper, line);
          wrapper.appendChild(line);
        });
        gsap.set(headingSplit.lines, { y: "100%" });

        const headingTl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 80%",
            end: "center 30%",
            scrub: 1,
          },
        });
        headingTl.to(headingSplit.lines, { y: "0%", stagger: 0.08, ease: "none" });
      }

      // Body text reveal — scrubbed, body reveals second
      if (bodyRef.current) {
        const bodySplit = new SplitText(bodyRef.current, { type: "lines" });
        bodySplit.lines.forEach((line) => {
          const wrapper = document.createElement("div");
          wrapper.style.overflow = "hidden";
          line.parentNode!.insertBefore(wrapper, line);
          wrapper.appendChild(line);
        });
        gsap.set(bodySplit.lines, { y: "100%" });

        const bodyTl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 50%",
            end: "bottom 20%",
            scrub: 1,
          },
        });
        bodyTl.to(bodySplit.lines, { y: "0%", stagger: 0.08, ease: "none" });
      }
    },
    { scope: containerRef }
  );

  const handleExplore = () => {
    router.push(`/${locale}/map`);
  };

  const handleHistory = () => {
    if (typeof window === "undefined") return;
    const endPos = scrollTriggerRef.current?.end;
    if (endPos === undefined) return;
    const win = window as unknown as WindowWithLenis;
    if (win.lenis) {
      win.lenis.scrollTo(endPos);
    } else {
      window.scrollTo({ top: endPos, behavior: "smooth" });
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
          <div ref={headingRef} className="text-heading mb-8">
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
          <div ref={bodyRef} className="text-body mb-12">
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
