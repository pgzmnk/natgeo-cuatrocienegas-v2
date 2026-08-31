"use client";

import { FC, Fragment, useRef, useEffect, useState } from "react";
import { SliceComponentProps } from "@prismicio/react";
import { Content } from "@prismicio/client";
import { useRouter } from "next/navigation";
import ExploreMapButton from "@/components/map/ExploreMapButton";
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
    // 24px was already a deliberate halving of an earlier 48px, but it did not
    // go far enough: rendered markers measured 192-302px wide, i.e. 49-77% of a
    // 393px phone, and the peer slice renders the same strings at 11px. The
    // label is anchored to the RIGHT of its pin (Marker anchor:"left"), so an
    // over-wide label is what pushes text off the map, where .mapboxgl-map's own
    // overflow:hidden shears it at the screen edge. Cap the width and ellipsize
    // rather than let one pin claim three quarters of the viewport.
    "margin-left:6px;padding:6px 10px;background:rgba(0,0,0,0.82);color:#FFE8E8;border-radius:4px;font-size:clamp(13px,3.4vw,24px);font-weight:600;line-height:1.1;white-space:nowrap;max-width:min(60vw,220px);overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,0.4);border:1px solid rgba(255,255,255,0.22);transition:all 0.2s;font-family:var(--font-averia-serif-libre,serif);";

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
// The 8 enabled pins span 13.30km; zoom 12 shows about 6.70km, so three pins sat
// entirely off-screen at rest and only 3 of 8 labels were fully legible. 10.3
// covers the full spread with margin. This is the framing of a decorative
// backdrop, not a navigation surface — the pins are duplicated by the Unfurl CTA.
const FOOTER_MAP_ZOOM = 10.3;

const footerContent = {
  en: {
    visitMapHintLines: ["Dive into", "each site's", "story"] as const,
    unfurlMap: "Unfurl Map",
    unfurlMapAria: "Unfurl map — open the full map",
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
    unfurlMap: "Desplegar mapa",
    unfurlMapAria: "Desplegar el mapa — abrir el mapa completo",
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
          // The footer map is decorative: a backdrop for the CTA with clickable
          // pins. It has no controls, no reset, and nothing anywhere in this
          // slice calls setCenter/flyTo/setZoom, so any camera the user moves
          // is moved permanently.
          //
          // It also fills the whole last screen (measured 393x852 = 100% of the
          // viewport on an iPhone 15). With interaction on, Mapbox attached
          // dragPan, dragRotate, touchZoomRotate and touchPitch — `scrollZoom:
          // false` alone left every one of those at its enabled default — so
          // every swipe on the final screen panned the basemap sideways while
          // Lenis scrolled the page vertically: two handlers acting on one
          // gesture. Measured: a drag starting on the map produced 11 of 11
          // touchmove events with defaultPrevented === true, against 0 of 10
          // for the identical drag starting on the footer scrim. Panning is
          // also what dragged pins off-screen, where .mapboxgl-map's own
          // overflow:hidden sheared their labels off at the screen edge.
          //
          // A CSS `touch-action` fix does NOT work here and was tested: with
          // the Mapbox touch classes stripped and touch-action computing to
          // `auto`, the page still moved 0px and 14 of 14 touchmoves were
          // preventDefault'd, because DragPanHandler calls preventDefault in JS
          // regardless of touch-action. Only turning the handlers off works.
          //
          // Marker clicks are unaffected: each pin is a DOM element carrying
          // its own click listener (see syncArticleMarkers above), not a
          // Mapbox map event.
          interactive: false,
          attributionControl: false,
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
        minHeight: "var(--app-height, 100vh)",
        background: "#000",
        boxSizing: "border-box",
        // Flex column so the hint and the footer scrim occupy DISJOINT bands.
        // Both used to be absolutely positioned — the hint centred on top:50%,
        // the scrim pinned to bottom:0 — so nothing stopped them colliding, and
        // once the CTA went full-width the button covered the middle line of the
        // hint entirely ("Dive into / [button] / story" at 360x640). The scrim's
        // height is content-driven and varies by locale and tap-target size, so
        // no hardcoded offset can be correct in both en and es; making the two
        // siblings in a column makes the separation structural instead.
        display: "flex",
        flexDirection: "column",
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
          // Desktop composition: the hint occupies the right 37.5%. On a 393px
          // phone that is 123px — about four characters at this type size, so
          // "story" broke mid-word into "stor" / "y". min() keeps the desktop
          // placement and guarantees at least 20rem of measure once the viewport
          // is too narrow for it. max() keeps a real left gutter below 320px,
          // where calc(100% - 20rem) alone goes negative and clipped the first
          // letter of every line ("ive into / ach site's / tory" at 280px).
          marginLeft:
            "min(calc(50% + 12.5%), max(clamp(1.5rem, 5vw, 3rem), calc(100% - 20rem)))",
          marginRight: "clamp(1.5rem, 5vw, 3rem)",
          // Take the band above the scrim and centre within it, rather than
          // centring on the section and overlapping the scrim.
          // 1 0 auto, and no min-height override: a flex item must NOT be
          // allowed to shrink below its content here. With `flex:1 1 auto;
          // min-height:0` the band shrank under the hint in short viewports and
          // `align-items:center` then pushed the overflow out BOTH sides — the
          // first line rendered above y=0 (top -95.8 at 667x375 es). Refusing to
          // shrink makes the section grow past its min-height instead, which is
          // the correct trade: a slightly taller last section beats clipped type.
          flex: "1 0 auto",
          display: "flex",
          alignItems: "center",
          zIndex: 8,
          pointerEvents: "none",
          userSelect: "none",
          textAlign: "left",
        }}
      >
        <div
          style={{
            display: "inline-block",
            maxWidth: "100%",
            padding: "clamp(0.6rem, 1.8vw, 1rem) clamp(0.85rem, 2.5vw, 1.35rem)",
            borderRadius: "14px",
            background: "rgba(0,0,0,0.1)",
            boxDecorationBreak: "clone",
            WebkitBoxDecorationBreak: "clone",
          }}
        >
          <p
            style={{
              margin: 0,
              fontFamily: "var(--font-bamba-bold, system-ui, sans-serif)",
              fontWeight: 700,
              // The width-only clamp ignored short viewports: in landscape the
              // es string "Sumergete en la historia de cada sitio" rendered a
              // 351.9px line box in a 234.9px column, running 53.1px past the
              // right edge of an 851px viewport, and at 932x430 the block was
              // 488.3px tall in a 430px section with the first line starting
              // above y=0. The 9vh term caps it by height: 35.4px at 851x393,
              // unchanged at 393x852 and unchanged at the 4rem desktop cap.
              fontSize: "clamp(2rem, min(5.5vw + 0.5rem, 9vh), 4rem)",
              lineHeight: 1.1,
              letterSpacing: "0.02em",
              color: "var(--color-pink)",
              // normal, not break-word: a squeezed column should overflow or
              // wrap between words, never split one.
              overflowWrap: "normal",
              textShadow: "0 1px 3px rgba(0,0,0,0.35)",
            }}
          >
            {content.visitMapHintLines.map((line, i) => (
              <Fragment key={i}>
                {i > 0 ? <br /> : null}
                {line}
              </Fragment>
            ))}
          </p>
        </div>
      </div>

      {/* Footer content overlaid at the bottom with a gradient scrim */}
      <div
        style={{
          // Was absolute/bottom:0; now the last item in the section's column,
          // which is what guarantees it can never sit on top of the hint.
          position: "relative",
          zIndex: 10,
          // Constant 3rem top/bottom took 324.4px — 82.5% of a 393px-tall
          // landscape section — for a band that is mostly dimmed gradient.
          padding: "clamp(1rem, 6vh, 3rem) 2rem",
          background:
            "linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 60%, transparent 100%)",
        }}
      >
        <div style={{ maxWidth: "800px", margin: "0 auto", textAlign: "center" }}>
          {/* Same placement as original footer CTA: centered under the scrim */}
          <div style={{ marginBottom: "2rem", textAlign: "center" }}>
            <ExploreMapButton
              variant="link"
              href={`/${locale}/${mapLocale}`}
              label={content.unfurlMap}
              ariaLabel={content.unfurlMapAria}
              className="w-full sm:inline-flex sm:w-auto max-w-full mx-auto justify-center"
            />
          </div>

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
                gap: "0.5rem 1rem",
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
                  // 14px text gave a 21px-tall target. Grow the box, not the type.
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: "44px",
                  padding: "0 0.75rem",
                  touchAction: "manipulation",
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
                  // 14px text gave a 21px-tall target. Grow the box, not the type.
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: "44px",
                  padding: "0 0.75rem",
                  touchAction: "manipulation",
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
                  // 14px text gave a 21px-tall target. Grow the box, not the type.
                  display: "inline-flex",
                  alignItems: "center",
                  minHeight: "44px",
                  padding: "0 0.75rem",
                  touchAction: "manipulation",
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
