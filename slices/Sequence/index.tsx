'use client';

import { FC, useRef, useMemo, useEffect, useState } from 'react';
import { Content, RichTextField, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import type { AnimationItem } from 'lottie-web';
import RichText from '@/components/RichText';
import { getPerformanceTier } from '@/hooks/usePerformanceDetection';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export type SequenceProps = SliceComponentProps<Content.SequenceSlice>;

interface TextSection {
  description: RichTextField;
  title: RichTextField;
  horizontalPosition: 'left' | 'center' | 'right';
  yPosition: number;
  startPercentage: number; // auto-computed from item count
  endPercentage: number; // auto-computed from item count
}

const POS = {
  left: 'text-left mr-auto',
  center: 'text-center mx-auto',
  right: 'text-right ml-auto',
} as const;

const BG = {
  transparent: '',
  color: 'backdrop-blur-sm',
  glassmorphism: 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl',
} as const;

const JUSTIFY = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
} as const;

const ALIGN = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
} as const;

const ITEM_VISIBLE_SECONDS = 8;
const ITEM_GAP_SECONDS = 2;
type TextSize = 'small' | 'medium' | 'large';
const TEXT_SIZE_WIDTH: Record<TextSize, string> = {
  small: 'max-w-xl',
  medium: 'max-w-2xl',
  large: 'max-w-4xl',
};

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor ?? '#FFFFFF';

  const primary = slice.primary as Record<string, unknown>;
  const lottieFile = primary.lottie_file as { url?: string } | undefined;
  const lottiePath = lottieFile?.url ?? null;
  const reversed = (primary.reversed as boolean) ?? false;
  const textColor = (primary.text_color as string) ?? mainColor;
  const backgroundType =
    (primary.background_type as 'transparent' | 'color' | 'glassmorphism') ?? 'transparent';
  const backgroundColor = (primary.background_color as string) ?? '#000000';
  const textSize = (primary.text_size as TextSize) ?? 'medium';

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const lottieRef = useRef<HTMLDivElement>(null);
  const lottieInstanceRef = useRef<AnimationItem | null>(null);
  const [totalFrames, setTotalFrames] = useState(100);
  const [isReady, setIsReady] = useState(false);

  const sections = useMemo<TextSection[]>(() => {
    const items = primary.text_items as Array<Record<string, unknown>> | undefined;
    if (!items?.length) return [];
    const totalDuration =
      items.length * ITEM_VISIBLE_SECONDS + Math.max(0, items.length - 1) * ITEM_GAP_SECONDS;
    return items.map((item, index) => {
      const startSec = index * (ITEM_VISIBLE_SECONDS + ITEM_GAP_SECONDS);
      const endSec = startSec + ITEM_VISIBLE_SECONDS;
      return {
        description: (item.description as RichTextField) ?? [],
        title: (item.title as RichTextField) ?? [],
        horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') ?? 'center',
        yPosition: 50 - ((item.y_position as number) ?? 0) / 2,
        startPercentage: (startSec / totalDuration) * 100,
        endPercentage: (endSec / totalDuration) * 100,
      };
    });
  }, [primary.text_items]);

  useEffect(() => {
    if (!lottieRef.current || lottieInstanceRef.current) return;
    if (!lottiePath) {
      setIsReady(true);
      return;
    }

    // The hero Lottie is ~18.9 MB and was fetched unconditionally, including on
    // save-data, 2G and <=2 GB-RAM devices. getPerformanceTier() already
    // classifies exactly those as 'low'; it had been written and then never
    // imported anywhere. Falling through here takes the same path a document
    // with an empty lottie_file takes, so the pin and the .seq-text timeline
    // still run — the animation is simply not downloaded.
    if (getPerformanceTier() === 'low') {
      setIsReady(true);
      return;
    }

    let anim: AnimationItem | null = null;

    (async () => {
      try {
        const lottieLib = await import('lottie-web');
        const lottie = lottieLib.default;

        anim = lottie.loadAnimation({
          container: lottieRef.current!,
          renderer: 'svg',
          loop: false,
          autoplay: false,
          path: lottiePath,
          rendererSettings: {
            preserveAspectRatio: 'xMidYMid slice',
          },
        });

        const currentAnim = anim;
        currentAnim.addEventListener('DOMLoaded', () => {
          setTotalFrames(Math.max(currentAnim.totalFrames, 1));
          lottieInstanceRef.current = currentAnim;
          currentAnim.goToAndStop(reversed ? currentAnim.totalFrames - 1 : 0, true);
          setIsReady(true);
        });
      } catch (error) {
        console.error('Failed to load lottie:', error);
        setIsReady(true);
      }
    })();

    return () => {
      if (anim) {
        anim.destroy();
        lottieInstanceRef.current = null;
      }
    };
  }, [lottiePath, reversed]);

  useGSAP(
    () => {
      const container = containerRef.current;
      const inner = innerRef.current;
      if (!container || !inner || !isReady) return;

      const textEls = gsap.utils.toArray<HTMLElement>('.seq-text', inner);

      textEls.forEach((el, i) => {
        const section = sections[i];
        if (section && section.startPercentage === 0) {
          gsap.set(el, { autoAlpha: 1, filter: 'blur(0px)' });
        } else {
          gsap.set(el, { autoAlpha: 0, filter: 'blur(5px)' });
        }
      });

      const tl = gsap.timeline();

      sections.forEach((section, i) => {
        const el = textEls[i];
        if (!el) return;

        const start = section.startPercentage / 100;
        const end = section.endPercentage / 100;
        const fadeInEnd = start + (end - start) * 0.25;
        const fadeOutStart = end - (end - start) * 0.25;

        if (section.startPercentage > 0) {
          tl.fromTo(
            el,
            { autoAlpha: 0, filter: 'blur(5px)' },
            { autoAlpha: 1, filter: 'blur(0px)', duration: fadeInEnd - start, ease: 'power2.out' },
            start
          );
        }

        tl.to(
          el,
          { autoAlpha: 0, filter: 'blur(5px)', duration: end - fadeOutStart, ease: 'power2.in' },
          fadeOutStart
        );
      });

      tl.to({}, { duration: 0.001 }, 1);

      const st = ScrollTrigger.create({
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        pin: inner,
        pinSpacing: false,
        anticipatePin: 1,
        scrub: 0.5,
        animation: tl,
        onUpdate: (self) => {
          if (lottieInstanceRef.current && totalFrames > 0) {
            const frame = Math.floor((reversed ? 1 - self.progress : self.progress) * (totalFrames - 1));
            lottieInstanceRef.current.goToAndStop(frame, true);
          }
        },
      });

      setTimeout(() => ScrollTrigger.refresh(), 100);

      return () => {
        st.kill();
        tl.kill();
      };
    },
    { scope: containerRef, dependencies: [isReady, sections, totalFrames] }
  );

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative w-full bg-black -mt-10 md:-mt-12"
      style={{ height: '500vh' }}
    >
      <div ref={innerRef} className="w-full h-screen overflow-hidden bg-black">
        <div
          ref={lottieRef}
          className="absolute inset-0 z-[1] h-full w-full [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover"
        />

        {sections.map((s, i) => (
          <div
            key={i}
            className={`seq-text absolute inset-x-0 z-[10] flex ${JUSTIFY[s.horizontalPosition]} px-6 md:px-10 lg:px-16 pointer-events-none`}
            style={{ top: `${s.yPosition}%`, transform: 'translateY(-50%)' }}
          >
            <div
              className={`w-full px-8 py-6 rounded-2xl ${POS[s.horizontalPosition]} ${TEXT_SIZE_WIDTH[textSize]} ${BG[backgroundType]}`}
              style={{
                color: textColor,
                backgroundColor:
                  backgroundType === 'color' && backgroundColor
                    ? `${backgroundColor}B3`
                    : undefined,
                textShadow: '4px 4px 10px rgba(0, 0, 0, 0.7)',
              }}
            >
              {isFilled.richText(s.title) && (
                <RichText
                  field={s.title}
                  config={{
                    textColor,
                    textAlign: ALIGN[s.horizontalPosition],
                    animated: false,
                    headingFont: 'font-bamba-bold',
                    bodyFont: 'font-bamba-bold',
                    sizeMode: 'display',
                  }}
                />
              )}
              {isFilled.richText(s.description) && (
                <RichText
                  field={s.description}
                  config={{
                    textColor,
                    textAlign: ALIGN[s.horizontalPosition],
                    animated: false,
                    headingFont: 'font-averia-serif-libre',
                    bodyFont: 'font-averia-serif-libre',
                    maxWidth: '100%',
                    sizeMode: 'display',
                  }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default Sequence;
