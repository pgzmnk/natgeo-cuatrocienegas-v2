"use client";

import { FC, Fragment, useRef, useState, useEffect } from "react";
import { Content, isFilled, asText } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRouter } from "next/navigation";
import useHydrationReady from "@/hooks/useHydrationReady";
import { Icon } from "@iconify/react";
import { useLocale } from "@/utils/clientLocaleUtils";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import type { LocationData } from "@/components/map/types";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);

// Compile-time only type alias — no runtime import of mapbox-gl
type MapboxModule = Awaited<typeof import("mapbox-gl")>["default"];

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.113834, 26.875622];
const DEFAULT_ZOOM = 13;
const START_ZOOM = 1;
// Hide the red beacon once the map has zoomed in enough that the region is recognisable
const PIN_HIDE_ZOOM = 5;

/** Renders text with Prismic line breaks (\n) as <br /> elements */
const textWithLineBreaks = (text: string, keyPrefix?: string) =>
  text.split("\n").map((part, i) => (
    <Fragment key={keyPrefix ? `${keyPrefix}-${i}` : i}>
      {i > 0 && <br />}
      {part}
    </Fragment>
  ));

export type MapOverviewProps = SliceComponentProps<Content.MapOverviewSlice>;

interface WindowWithLenis extends Window {
  lenis?: { scrollTo: (target: number | string, options?: Record<string, unknown>) => void };
}

// Matches the marker style used in components/map/MapMarkers.tsx so all article pins
// look the same whether the user is on the home page or the full /map route.
const createArticleMarkerEl = (loc: LocationData): HTMLDivElement => {
  const el = document.createElement("div");
  el.style.cssText = "display:flex;align-items:center;cursor:pointer;transition:transform 0.2s;";

  const dot = document.createElement("div");
  dot.style.cssText = `width:24px;height:24px;border-radius:50%;background:${loc.enabled ? "#FFCC00" : "#808080"
    };border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);transition:transform 0.2s,box-shadow 0.2s;`;

  const label = document.createElement("div");
  label.textContent = loc.title || loc.name;
  label.style.cssText =
    "margin-left:8px;padding:4px 8px;background:rgba(0,0,0,0.8);color:#FFE8E8;border-radius:4px;font-size:12px;font-weight:500;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.2);transition:all 0.2s;";

  el.addEventListener("mouseenter", () => {
    dot.style.transform = "scale(1.2)";
    label.style.backgroundColor = "rgba(0,0,0,0.95)";
  });
  el.addEventListener("mouseleave", () => {
    dot.style.transform = "scale(1)";
    label.style.backgroundColor = "rgba(0,0,0,0.8)";
  });

  el.appendChild(dot);
  el.appendChild(label);
  return el;
};

const MapOverview: FC<MapOverviewProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const mapboxRef = useRef<MapboxModule | null>(null);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const rotationFrameRef = useRef<number | null>(null);
  // Separate refs so default beacon and article markers can be toggled independently
  const defaultPinRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const articleMarkerInstances = useRef<any[]>([]);

  const [locations, setLocations] = useState<LocationData[]>([]);
  const [markersVisible, setMarkersVisible] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

  const { locale } = useLocale();
  const router = useRouter();

  const mapContent = {
    en: {
      buttonExplore: 'Navigate the landscape',
      buttonHistory: 'How did we get here?',
      ariaExplore: 'Explore the map',
      ariaHistory: 'Continue scrolling',
    },
    es: {
      buttonExplore: 'Navega el paisaje',
      buttonHistory: '¿Cómo llegamos aquí?',
      ariaExplore: 'Explorar el mapa',
      ariaHistory: 'Continuar desplazándose',
    },
  };
  const t = mapContent[locale as keyof typeof mapContent] ?? mapContent.en;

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

        // Dynamic import — keeps mapbox-gl out of the SSR bundle entirely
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
                if (map.getLayer(layer)) map.setLayoutProperty(layer, "visibility", "none");
              } catch {
                // layer may not exist in this style
              }
            });

            // Default beacon — visible during the zoomed-out phase; hidden once article markers appear
            addDefaultPin(mapboxgl, map);

            // Hide/show the beacon based on zoom level so it disappears well before
            // the fly-in reaches DEFAULT_ZOOM (article markers take over at that point)
            map.on("zoom", () => {
              if (defaultPinRef.current) {
                defaultPinRef.current.style.display =
                  map.getZoom() >= PIN_HIDE_ZOOM ? "none" : "";
              }
            });

            const locs = locationsRef.current;
            if (locs.length > 0) addArticleMarkers(mapboxgl, map, locs);

            // Capture refs for the trigger closures so they read the correct DOM element
            const triggerEl = headingRef.current ?? containerRef.current;

            // Flag prevents the moveend handler from firing if the user scrolls back
            // before the zoom-in animation completes
            let pendingShow = false;

            const startRotation = () => {
              const rotate = () => {
                // Slow the rotation slightly so the cinematic orbit feels calmer
                map.setBearing((map.getBearing() + 0.015) % 360);
                rotationFrameRef.current = requestAnimationFrame(rotate);
              };
              rotationFrameRef.current = requestAnimationFrame(rotate);
            };

            const stopRotation = () => {
              if (rotationFrameRef.current !== null) {
                cancelAnimationFrame(rotationFrameRef.current);
                rotationFrameRef.current = null;
              }
            };

            const st = ScrollTrigger.create({
              trigger: triggerEl,
              start: "top 30%",
              end: "bottom 40%",

              onEnter: () => {
                pendingShow = true;
                map.flyTo({
                  center: CUATRO_CIENEGAS_CENTER,
                  zoom: DEFAULT_ZOOM,
                  // bearing: 45, // Tilt map 45 degrees yaw
                  pitch: 65,   // Tilt map 45 degrees pitch
                  duration: 3000,
                  essential: true,
                });
                // Show article markers and begin rotation once the native fly-in completes
                map.once("moveend", () => {
                  if (pendingShow) {
                    pendingShow = false;
                    setMarkersVisible(true);
                    startRotation();
                  }
                });
              },

              onLeaveBack: () => {
                // Cancel pending marker reveal, stop rotation, and immediately hide markers
                pendingShow = false;
                stopRotation();
                setMarkersVisible(false);
                map.flyTo({
                  center: CUATRO_CIENEGAS_CENTER,
                  zoom: START_ZOOM,
                  pitch: 0,
                  bearing: 0,
                  duration: 2000,
                  essential: true,
                });
              },

              // Re-entering from below (user scrolled past, then back up) — markers already visible
              onEnterBack: () => {
                setMarkersVisible(true);
                startRotation();
              },
            });

            scrollTriggerRef.current = st;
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
      scrollTriggerRef.current?.kill();
      scrollTriggerRef.current = null;
      if (rotationFrameRef.current !== null) {
        cancelAnimationFrame(rotationFrameRef.current);
        rotationFrameRef.current = null;
      }
      mapRef.current?.remove();
      mapRef.current = null;
      mapboxRef.current = null;
      defaultPinRef.current = null;
      articleMarkerInstances.current = [];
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
    // Red beacon — visible while the map is zoomed out to space; inverse of article markers
    el.style.cssText =
      "width:14px;height:14px;background:#FF0000;border-radius:50%;border:2px solid rgba(255,255,255,0.85);box-shadow:0 0 8px rgba(255,0,0,0.7);";
    defaultPinRef.current = el;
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
      const el = createArticleMarkerEl(loc);
      el.style.display = "none"; // hidden until zoom-in completes
      el.addEventListener("click", () => {
        setSelectedLocation(loc);
        router.push(loc.url);
      });
      const marker = new mapboxgl.Marker({ element: el, anchor: "left" })
        .setLngLat(loc.coordinates)
        .addTo(map);
      articleMarkerInstances.current.push(marker);
    });
  };

  // Effect 3: Add article markers when locations arrive after map is already loaded
  useEffect(() => {
    if (!mapRef.current || !mapboxRef.current || locations.length === 0) return;
    const map = mapRef.current;
    if (!map.isStyleLoaded()) return;
    addArticleMarkers(mapboxRef.current, map, locations);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locations]);

  // Effect 4: Sync marker and default-pin visibility.
  // Depends on `locations` so freshly-added markers pick up the current visible state immediately.
  useEffect(() => {
    articleMarkerInstances.current.forEach((marker) => {
      const el = marker.getElement() as HTMLElement;
      el.style.display = markersVisible ? "" : "none";
    });
    if (defaultPinRef.current) {
      defaultPinRef.current.style.display = markersVisible ? "none" : "";
    }
  }, [markersVisible, locations]);

  // Wait for fonts + frames before SplitText runs — avoids split on unstyled text
  const ready = useHydrationReady(true);


  // Effect 5: GSAP text animation — completely independent of Mapbox init
  useGSAP(
    () => {
      if (!ready || !containerRef.current) return;

      const splits: SplitText[] = [];

      const headingSplit = headingRef.current
        ? new SplitText(headingRef.current, { type: "words", preserveWhitespace: true })
        : null;
      const bodySplit = bodyRef.current
        ? new SplitText(bodyRef.current, { type: "words", preserveWhitespace: true })
        : null;

      if (headingSplit) {
        splits.push(headingSplit);
        gsap.set(headingSplit.words, { opacity: 0 });
      }
      if (bodySplit) {
        splits.push(bodySplit);
        gsap.set(bodySplit.words, { opacity: 0 });
      }

      if (headingSplit || bodySplit) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 70%",
            end: "center center",
            scrub: 0.1,
          },
        });

        if (headingSplit) {
          tl.to(headingSplit.words, {
            opacity: 1,
            color: "var(--color-pink)",
            stagger: 0.08,
            duration: 0,
            ease: "none",
          });
        }
        if (bodySplit) {
          tl.to(bodySplit.words, {
            opacity: 1,
            color: "var(--color-white)",
            stagger: 0.04,
            duration: 0,
            ease: "none",
          });
        }
      }

      return () => {
        splits.forEach((s) => s.revert());
      };
    },
    { scope: containerRef, dependencies: [ready], revertOnUpdate: true }
  );

  const handleExplore = () => {
    router.push(`/${locale}/map`);
  };

  const handleHistory = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as WindowWithLenis;
    const currentSlice = containerRef.current;
    const nextSlice = currentSlice?.nextElementSibling as HTMLElement | null;

    // First, gently scroll to (or keep) the bottom of the current slice,
    // then after a short pause, continue into the next slice.
    const scrollTo = (target: number | string) => {
      if (win.lenis) {
        win.lenis.scrollTo(target, { duration: 1 });
      } else {
        const top = typeof target === "number" ? target : document.body.scrollHeight;
        window.scrollTo({ top, behavior: "smooth" });
      }
    };

    if (currentSlice) {
      const sliceRect = currentSlice.getBoundingClientRect();
      const bottomTarget = sliceRect.top + window.scrollY + sliceRect.height - window.innerHeight;
      scrollTo(bottomTarget);

      if (nextSlice) {
        const nextTarget = nextSlice.getBoundingClientRect().top + window.scrollY;
        // Pause briefly at the bottom of the current slice before continuing.
        window.setTimeout(() => {
          scrollTo(nextTarget);
        }, 900);
      }
    } else if (nextSlice) {
      const nextTarget = nextSlice.getBoundingClientRect().top + window.scrollY;
      scrollTo(nextTarget);
    } else {
      scrollTo("bottom");
    }
  };

  void selectedLocation;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
      className="relative md:flex md:flex-row"
    >
      {/* Map panel — sticky on mobile (map locks in place while text scrolls over), sticky left on desktop */}
      <div className="sticky top-0 h-[100svh] w-full pointer-events-none md:pointer-events-auto md:w-1/2 md:h-screen md:shrink-0">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Text panel — pulls up over sticky map on mobile (transparent bg), right panel on desktop */}
      <div className="-mt-[100svh] min-h-[200vh] relative z-10 w-full bg-transparent pt-[55vh] px-4 sm:px-6 md:px-8 lg:px-20 pb-16 md:pb-0 flex flex-col justify-start md:mt-0 md:min-h-0 md:z-auto md:w-1/2 md:bg-black md:flex md:flex-col md:justify-center md:pt-0 text-white">
        {isFilled.richText(slice.primary.heading) && (
          <h2
            ref={headingRef}
            className="shadow-text font-bamba-bold text-2xl sm:text-3xl md:text-5xl lg:text-6xl mb-4 sm:mb-5 md:mb-8 leading-tight"
          >
            {textWithLineBreaks(asText(slice.primary.heading))}
          </h2>
        )}

        {isFilled.richText(slice.primary.body) && (
          <p
            ref={bodyRef}
            className="shadow-text font-averia text-base sm:text-lg md:text-xl lg:text-2xl mb-6 sm:mb-8 md:mb-12 leading-relaxed"
            style={{ color: "var(--color-pink)" }}
          >
            {slice.primary.body.map((block, index) => {
              const text = "text" in block ? block.text : asText([block]);
              return (
                <span key={index}>
                  {textWithLineBreaks(text, `body-${index}`)}
                  {index < slice.primary.body.length - 1 && <br />}
                </span>
              );
            })}
          </p>
        )}

        {/* CTA button — static, always visible, NOT animated */}
        {slice.primary.cta_label && isFilled.link(slice.primary.cta_link) && (
          <div className="mb-4 sm:mb-5 md:mb-8">
            <a
              href={(slice.primary.cta_link as { url?: string }).url || "#"}
              className="font-bamba-bold inline-block px-5 sm:px-6 md:px-8 py-2.5 sm:py-3 md:py-4 border border-white text-white hover:bg-white hover:text-black transition-colors duration-200 text-sm sm:text-base md:text-base min-h-[44px] flex items-center"
            >
              {slice.primary.cta_label}
            </a>
          </div>
        )}

        {/* Action buttons — stack vertically on mobile, grid/flex wrap on tablet+, horizontal on desktop */}
        <div className="mt-2 flex flex-col gap-3 sm:gap-4 md:gap-5 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            onClick={handleExplore}
            aria-label={t.ariaExplore}
            className="font-bamba-bold rounded-[18px] px-4 sm:px-6 md:px-10 h-12 sm:h-14 md:h-16 min-h-[44px] sm:flex-1 sm:min-w-max flex items-center justify-center gap-2 sm:gap-3 md:gap-4 cursor-pointer shadow-[0_14px_30px_rgba(0,0,0,0.45)] hover:shadow-[0_10px_22px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 text-xs sm:text-sm md:text-lg tracking-[0.15em] sm:tracking-[0.18em] transition-all duration-300 text-center"
            style={{ backgroundColor: "#FACC15", color: "#000" }}
          >
            <Icon icon="material-symbols:map" width="20" height="20" className="sm:w-6 sm:h-6 md:w-6 md:h-6 flex-shrink-0" />
            <span className="truncate sm:whitespace-normal">{t.buttonExplore}</span>
          </button>

          <button
            onClick={handleHistory}
            aria-label={t.ariaHistory}
            className="font-bamba-bold rounded-[18px] px-4 sm:px-6 md:px-10 h-12 sm:h-14 md:h-16 min-h-[44px] sm:flex-1 sm:min-w-max flex items-center justify-center gap-2 sm:gap-3 md:gap-4 border-2 cursor-pointer hover:-translate-y-0.5 text-xs sm:text-sm md:text-lg tracking-[0.15em] sm:tracking-[0.18em] transition-all duration-300 text-center"
            style={{ backgroundColor: "#000", borderColor: "#FACC15", color: "#FACC15" }}
          >
            <Icon icon="guidance:down-arrow" width="20" height="20" className="sm:w-6 sm:h-6 md:w-6 md:h-6 flex-shrink-0" />
            <span className="truncate sm:whitespace-normal">{t.buttonHistory}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default MapOverview;
