"use client";

import { FC, useRef, useEffect, useState } from "react";
import { SliceComponentProps } from "@prismicio/react";
import { Content } from "@prismicio/client";
import { useRouter } from "next/navigation";
import TransitionLink from "@/animations/TransitionLink";
import { useLocale } from "@/utils/clientLocaleUtils";
import { getFullLocale, getSimpleLocale } from "@/i18n";
import { createClient } from "@/prismicio";
import { articlesToLocations } from "@/utils/articleToLocation";
import type { LocationData } from "@/components/map/types";

// Compile-time only type alias — no runtime import of mapbox-gl
type MapboxModule = Awaited<typeof import("mapbox-gl")>["default"];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MapInstance = any;

/** Footer map article pins (~50% scale vs previous 48px label) */
const createArticleMarkerEl = (loc: LocationData): HTMLDivElement => {
  const el = document.createElement("div");
  el.style.cssText = "display:flex;align-items:center;cursor:pointer;transition:transform 0.2s;";

  const dot = document.createElement("div");
  dot.style.cssText = `width:20px;height:20px;border-radius:50%;background:${loc.enabled ? "#FFCC00" : "#808080"
    };border:1.5px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.35);transition:transform 0.2s,box-shadow 0.2s;`;

  const label = document.createElement("div");
  label.textContent = loc.title || loc.name;
  label.style.cssText =
    "margin-left:6px;padding:6px 10px;background:rgba(0,0,0,0.82);color:#FFE8E8;border-radius:4px;font-size:24px;font-weight:600;line-height:1.1;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.22);transition:all 0.2s;font-family:system-ui,-apple-system,sans-serif;";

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

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.113834, 26.875622];
const FOOTER_MAP_ZOOM = 12;

const footerContent = {
  en: {
    visitMapHintLines: ["Dive into", "each site's", "story"] as const,
    ctaButton: "CONTINUE EXPLORING",
    privacyTitle: "PRIVACY POLICY & LEGAL",
    termsOfUse: "Terms of Use",
    privacyPolicy: "Privacy Policy",
    cookieSettings: "Cookies Settings",
    termsUrl: "https://disneytermsofuse.com/spanish-latin-american/",
    privacyUrl: "https://privacy.thewaltdisneycompany.com/en/privacy-policy/",
    cookiesUrl:
      "https://privacy.thewaltdisneycompany.com/en/privacy-controls/online-tracking-and-advertising/",
    copyright1: "Copyright © 2025 National Geographic Society",
    copyright2:
      "Copyright © 2025 National Geographic Partners, LLC. All rights reserved",
  },
  es: {
    visitMapHintLines: [
      "Sumérgete en la",
      "historia de cada",
      "sitio",
    ] as const,
    ctaButton: "CONTINUAR EXPLORANDO",
    privacyTitle: "POLÍTICA DE PRIVACIDAD Y LEGAL",
    termsOfUse: "Términos de Uso",
    privacyPolicy: "Política de Privacidad",
    cookieSettings: "Configuración de Cookies",
    termsUrl: "https://disneytermsofuse.com/spanish-latin-american/",
    privacyUrl:
      "https://privacy.thewaltdisneycompany.com/es-es/politica-de-privacidad/",
    cookiesUrl:
      "https://privacy.thewaltdisneycompany.com/en/privacy-controls/online-tracking-and-advertising/",
    copyright1: "Copyright © 2025 National Geographic Society",
    copyright2:
      "Copyright © 2025 National Geographic Partners, LLC. Todos los derechos reservados",
  },
};

export type FooterMapProps = SliceComponentProps<Content.FooterMapSlice>;

const FooterMap: FC<FooterMapProps> = ({ slice }) => {
  const { locale, isSpanish } = useLocale();
  const content = footerContent[locale as keyof typeof footerContent] ?? footerContent.en;
  const mapLocale = isSpanish ? "mapa" : "map";
  const router = useRouter();

  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance>(null);
  const mapboxRef = useRef<MapboxModule | null>(null);
  const locationsRef = useRef<LocationData[]>([]);
  const articleMarkerInstances = useRef<Array<{ remove: () => void }>>([]);

  const [locations, setLocations] = useState<LocationData[]>([]);

  useEffect(() => {
    locationsRef.current = locations;
  }, [locations]);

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
        // map still renders without pins
      }
    };
    fetchLocations();
  }, [locale]);

  const clearArticleMarkers = () => {
    articleMarkerInstances.current.forEach((m) => m.remove());
    articleMarkerInstances.current = [];
  };

  const syncArticleMarkers = (mapboxgl: MapboxModule, map: MapInstance, locs: LocationData[]) => {
    if (!map.isStyleLoaded?.()) return;
    clearArticleMarkers();
    const pathMap = isSpanish ? "mapa" : "map";
    locs.forEach((loc) => {
      if (!loc.enabled) return;
      const el = createArticleMarkerEl(loc);
      el.addEventListener("click", () => {
        router.push(`/${locale}/${pathMap}?article=${encodeURIComponent(loc.uid)}`);
      });
      const marker = new mapboxgl.Marker({ element: el, anchor: "left" })
        .setLngLat(loc.coordinates)
        .addTo(map);
      articleMarkerInstances.current.push(marker);
    });
  };

  // Init Mapbox only when the section scrolls into view — keeps it out of the
  // initial bundle and avoids corrupting the Lenis/GSAP scroll initialisation.
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || mapRef.current) return;

        observer.disconnect();

        // Dynamic import — keeps mapbox-gl out of the SSR/initial bundle entirely
        const [mapboxgl] = (await Promise.all([
          import("mapbox-gl").then((m) => m.default),
          import("mapbox-gl/dist/mapbox-gl.css" as string),
        ])) as [MapboxModule, unknown];

        mapboxRef.current = mapboxgl;
        mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

        const map = new mapboxgl.Map({
          container,
          style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
          center: CUATRO_CIENEGAS_CENTER,
          zoom: FOOTER_MAP_ZOOM,
          scrollZoom: false,
          attributionControl: false,
          interactive: true,
        });

        map.on("load", () => {
          // Hide star/sky/atmosphere layers if present in this style
          ["star", "sky", "atmosphere"].forEach((layer) => {
            try {
              if (map.getLayer(layer))
                map.setLayoutProperty(layer, "visibility", "none");
            } catch {
              // layer may not exist in this style — safe to ignore
            }
          });
          const locs = locationsRef.current;
          if (locs.length > 0) syncArticleMarkers(mapboxgl, map, locs);
        });

        mapRef.current = map;
      },
      { threshold: 0.05 }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      clearArticleMarkers();
      mapboxRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map init once; markers synced in separate effect
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = mapboxRef.current;
    if (!map || !mapboxgl || locations.length === 0) return;
    if (!map.isStyleLoaded()) return;
    syncArticleMarkers(mapboxgl, map, locations);
  }, [locations, locale, isSpanish]);

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      style={{
        position: "relative",
        minHeight: "100vh",
        background: "#000",
        boxSizing: "border-box",
      }}
    >
      {/* Map fills the entire section */}
      <div
        ref={mapContainerRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      />

      {/* Map hint: right half — starts ¼ of the way from screen center toward the right edge (62.5%) */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: "calc(50% + 12.5%)",
          right: "clamp(1.5rem, 5vw, 3rem)",
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 8,
          pointerEvents: "none",
          userSelect: "none",
          textAlign: "left",
        }}
      >
        <p
          style={{
            margin: 0,
            display: "flex",
            flexDirection: "column",
            gap: "clamp(0.85rem, 2.8vw, 1.65rem)",
            fontFamily: "var(--font-bamba-bold, system-ui, sans-serif)",
            fontWeight: 700,
            fontSize: "clamp(3rem, 9.5vw, 6.25rem)",
            lineHeight: 1,
            letterSpacing: "0.02em",
            color: "rgba(255, 255, 255, 0.96)",
            textShadow:
              "0 2px 28px rgba(0,0,0,0.88), 0 1px 6px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,1)",
          }}
        >
          {content.visitMapHintLines.map((line, i) => (
            <span key={i} style={{ display: "block", lineHeight: 1 }}>
              {line}
            </span>
          ))}
        </p>
      </div>

      {/* Footer content overlaid at the bottom with a gradient scrim */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          padding: "3rem 2rem",
          background:
            "linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 60%, transparent 100%)",
        }}
      >
        <div style={{ maxWidth: "800px", margin: "0 auto", textAlign: "center" }}>
          {/* CTA Button */}
          <TransitionLink
            href={`/${locale}/${mapLocale}`}
            style={{ display: "inline-block", marginBottom: "2rem" }}
          >
            <button
              style={{
                backgroundColor: "#FACC15",
                color: "#000",
                fontFamily: "var(--font-bamba-bold, system-ui, sans-serif)",
                fontWeight: 700,
                padding: "1rem 2.75rem",
                borderRadius: "18px",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                fontSize: "1rem",
                letterSpacing: "0.18em",
                boxShadow: "0 14px 30px rgba(0,0,0,0.45)",
                transform: "translateY(0)",
                transition: "background-color 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease",
              }}
              onMouseEnter={(e) =>
                Object.assign(e.currentTarget.style, {
                  backgroundColor: "#FBBF24",
                  boxShadow: "0 10px 22px rgba(0,0,0,0.4)",
                  transform: "translateY(-2px)",
                })
              }
              onMouseLeave={(e) =>
                Object.assign(e.currentTarget.style, {
                  backgroundColor: "#FACC15",
                  boxShadow: "0 14px 30px rgba(0,0,0,0.45)",
                  transform: "translateY(0)",
                })
              }
            >
              <span>{content.ctaButton}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeMiterlimit="10"
                  strokeWidth="1.5"
                  d="m14 16l4-4m0 0l-4-4m4 4H6"
                />
              </svg>
            </button>
          </TransitionLink>

          {/* Privacy & Legal */}
          <div style={{ marginBottom: "1.5rem" }}>
            <h3
              style={{
                color: "#ffffff",
                fontWeight: "bold",
                fontSize: "0.75rem",
                letterSpacing: "0.1em",
                marginBottom: "1rem",
              }}
            >
              {content.privacyTitle}
            </h3>
            <nav
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "1rem",
                justifyContent: "center",
              }}
            >
              <a
                href={content.termsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "rgba(255,255,255,0.8)",
                  fontSize: "0.875rem",
                  textDecoration: "none",
                }}
              >
                {content.termsOfUse}
              </a>
              <a
                href={content.privacyUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "rgba(255,255,255,0.8)",
                  fontSize: "0.875rem",
                  textDecoration: "none",
                }}
              >
                {content.privacyPolicy}
              </a>
              <a
                href={content.cookiesUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "rgba(255,255,255,0.8)",
                  fontSize: "0.875rem",
                  textDecoration: "none",
                  cursor: "pointer",
                }}
              >
                {content.cookieSettings}
              </a>
            </nav>
          </div>

          {/* Copyright */}
          <div
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: "0.75rem",
              lineHeight: "1.6",
            }}
          >
            <p>{content.copyright1}</p>
            <p>{content.copyright2}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FooterMap;
