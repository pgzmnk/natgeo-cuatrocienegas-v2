"use client";

import { FC, useRef } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import RichText from '@/components/RichText';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export type BeforeAfterProps = SliceComponentProps<Content.BeforeAfterSlice>;

type BeforeAfterPrimaryWithCaptions = Content.BeforeAfterSliceDefaultPrimary & {
  before_title?: RichTextField;
  before_subtitle?: RichTextField;
  after_title?: RichTextField;
  after_subtitle?: RichTextField;
};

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

    tl.fromTo(beforeRef.current,
      { clipPath: "inset(0 0 0 0)" },
      { clipPath: "inset(0 0 0 100%)", duration: 1, ease: "power2.inOut" },
      0
    );

    if (dividerRef.current) {
      tl.fromTo(dividerRef.current, { left: "0%" }, { left: "100%", duration: 1, ease: "power2.inOut" }, 0);
    }

    if (beforeLabelRef.current && afterLabelRef.current) {
      tl.to(beforeLabelRef.current, { opacity: 0, duration: 0.2 }, 0.3);
      tl.to(afterLabelRef.current, { opacity: 1, duration: 0.2 }, 0.5);
    }

    return () => { tl.kill(); };
  }, { scope: containerRef, revertOnUpdate: true });

  if (!isFilled.image(slice.primary.before_image) || !isFilled.image(slice.primary.after_image)) {
    return null;
  }

  const primary = slice.primary as unknown as BeforeAfterPrimaryWithCaptions;

  return (
    <section ref={containerRef} data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="relative bg-black h-[300vh]" style={{ isolation: 'isolate' }}>
      <div ref={pinRef} className="relative w-full h-dvh overflow-hidden">
        {/* After image (bottom layer) */}
        <PrismicNextImage field={slice.primary.after_image} fill className="object-contain md:object-cover" priority sizes="100vw" />
        {/* Before image (top layer with clip) */}
        <div ref={beforeRef} className="absolute inset-0">
          <PrismicNextImage field={slice.primary.before_image} fill className="object-contain md:object-cover" priority sizes="100vw" />
        </div>

        {/* Divider line */}
        <div
          ref={dividerRef}
          className="absolute top-0 bottom-0 w-[2px] bg-white z-30 shadow-[0_0_8px_rgba(0,0,0,0.5)]"
          style={{ left: '0%', transform: 'translateX(-50%)' }}
        />

        {/* Before label */}
        <div ref={beforeLabelRef} className="absolute bottom-8 left-8 md:bottom-12 md:left-12 z-20 text-white drop-shadow-2xl space-y-2">
          {isFilled.richText(primary.before_subtitle) && (
            <RichText field={primary.before_subtitle} config={{ textColor: '#FFFFFF', textAlign: 'text-left', animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', maxWidth: '100%' }} />
          )}
          {isFilled.richText(primary.before_title) && (
            <RichText field={primary.before_title} config={{ textColor: '#FFFFFF', textAlign: 'text-left', animated: false, headingFont: 'font-bamba-bold', bodyFont: 'font-bamba-bold', maxWidth: '100%' }} />
          )}
        </div>

        {/* After label */}
        <div ref={afterLabelRef} className="absolute bottom-8 left-8 md:bottom-12 md:left-12 z-20 text-white drop-shadow-2xl space-y-2 opacity-0">
          {isFilled.richText(primary.after_subtitle) && (
            <RichText field={primary.after_subtitle} config={{ textColor: '#FFFFFF', textAlign: 'text-left', animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', maxWidth: '100%' }} />
          )}
          {isFilled.richText(primary.after_title) && (
            <RichText field={primary.after_title} config={{ textColor: '#FFFFFF', textAlign: 'text-left', animated: false, headingFont: 'font-bamba-bold', bodyFont: 'font-bamba-bold', maxWidth: '100%' }} />
          )}
        </div>

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/20 pointer-events-none" />
      </div>
    </section>
  );
};

export default BeforeAfter;
