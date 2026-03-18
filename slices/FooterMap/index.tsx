"use client";

import { FC, useRef, useEffect } from "react";
import { SliceComponentProps } from "@prismicio/react";
import { Content } from "@prismicio/client";
import TransitionLink from "@/animations/TransitionLink";
import { useLocale } from "@/utils/clientLocaleUtils";

// Compile-time only type alias — no runtime import of mapbox-gl
type MapboxModule = Awaited<typeof import("mapbox-gl")>["default"];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MapInstance = any;

const CUATRO_CIENEGAS_CENTER: [number, number] = [-102.113834, 26.875622];
const FOOTER_MAP_ZOOM = 10;

const footerContent = {
  en: {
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

  const containerRef = useRef<HTMLElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance>(null);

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
        });

        mapRef.current = map;
      },
      { threshold: 0.05 }
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      style={{ position: "relative", minHeight: "100vh", background: "#000" }}
    >
      {/* Map fills the entire section */}
      <div
        ref={mapContainerRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      />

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
