"use client";

import { FC, useRef } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import RichText from "@/components/RichText";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

export type BeforeAfterProps = SliceComponentProps<Content.BeforeAfterSlice>;

type BeforeAfterPrimaryWithCaptions = Content.BeforeAfterSliceDefaultPrimary & {
  before_title?: RichTextField;
  before_subtitle?: RichTextField;
  after_title?: RichTextField;
  after_subtitle?: RichTextField;
};

const imageStyle = { objectFit: "contain" as const, objectPosition: "center" };
const imageSizes = "(max-width: 768px) 100vw, 75vw";
const subtitleConfig = { textColor: "#FFFFFF", textAlign: "text-left" as const, animated: false, headingFont: "font-averia-serif-libre", bodyFont: "font-averia-serif-libre", maxWidth: "100%" };
const titleConfig = { textColor: "#FFFFFF", textAlign: "text-left" as const, animated: false, headingFont: "averia", bodyFont: "averia", maxWidth: "100%" };

const BeforeAfter: FC<BeforeAfterProps> = ({ slice }) => {
  const containerRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const beforeLabelRef = useRef<HTMLDivElement>(null);
  const afterLabelRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!containerRef.current || !pinRef.current || !beforeRef.current) return;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: containerRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5,
        pin: pinRef.current,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });

    tl.fromTo(
      beforeRef.current,
      { clipPath: "inset(0 0 0 0)" },
      { clipPath: "inset(0 0 0 100%)", duration: 1, ease: "power2.inOut" },
      0
    );

    if (dividerRef.current) {
      tl.fromTo(dividerRef.current, { left: "-2px" }, { left: "100%", duration: 1, ease: "power2.inOut" }, 0);
    }

    if (beforeLabelRef.current && afterLabelRef.current) {
      tl.to(beforeLabelRef.current, { opacity: 0, duration: 0.2 }, 0.3);
      tl.to(afterLabelRef.current, { opacity: 1, duration: 0.2 }, 0.5);
    }

    return () => tl.kill();
  }, { scope: containerRef, revertOnUpdate: true });

  const { before_image, after_image } = slice.primary;

  if (!isFilled.image(before_image) || !isFilled.image(after_image)) {
    return null;
  }

  const primary = slice.primary as unknown as BeforeAfterPrimaryWithCaptions;
  const { width = 1, height = 1 } = after_image.dimensions || {};
  const aspectRatio = width / height;

  return (
    <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined} data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined} className="relative bg-black h-[300vh]" style={{ isolation: "isolate" }}>
      <div ref={pinRef} className="relative w-full h-dvh flex items-center justify-center">
        <div className="relative w-full md:w-3/4 max-h-full overflow-hidden" style={{ aspectRatio }}>
          <PrismicNextImage field={after_image} fill style={imageStyle} loading="eager" sizes={imageSizes} fallbackAlt="" />

          <div ref={beforeRef} className="absolute inset-0">
            <PrismicNextImage field={before_image} fill style={imageStyle} loading="eager" sizes={imageSizes} fallbackAlt="" />
          </div>

          <div
            ref={dividerRef}
            className="absolute top-0 bottom-0 w-0.5 bg-white z-30 shadow-[0_0_8px_rgba(0,0,0,0.5)]"
            style={{ left: "-2px" }}
          />

          <div ref={beforeLabelRef} className="absolute bottom-4 left-4 md:bottom-8 md:left-8 z-20 text-white drop-shadow-2xl space-y-1 md:space-y-2">
            {isFilled.richText(primary.before_subtitle) && <RichText field={primary.before_subtitle} config={subtitleConfig} />}
            {isFilled.richText(primary.before_title) && <RichText field={primary.before_title} config={titleConfig} />}
          </div>

          <div ref={afterLabelRef} className="absolute bottom-4 left-4 md:bottom-8 md:left-8 z-20 text-white drop-shadow-2xl space-y-1 md:space-y-2 opacity-0">
            {isFilled.richText(primary.after_subtitle) && <RichText field={primary.after_subtitle} config={subtitleConfig} />}
            {isFilled.richText(primary.after_title) && <RichText field={primary.after_title} config={titleConfig} />}
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/20 pointer-events-none" />
        </div>
      </div>
    </section>
  );
};

export default BeforeAfter;
