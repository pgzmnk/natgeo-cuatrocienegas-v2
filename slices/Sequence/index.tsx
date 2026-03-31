'use client';

import { FC, useRef, useMemo, useEffect, useState } from 'react';
import { Content, RichTextField, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import type { AnimationItem } from 'lottie-web';
import RichText from '@/components/RichText';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export type SequenceProps = SliceComponentProps<Content.SequenceSlice>;

interface TextSection {
  subtitle: RichTextField;
  title: RichTextField;
  description: RichTextField;
  horizontalPosition: 'left' | 'center' | 'right';
  yPosition: number;
  textColor: string;
  backgroundType: 'transparent' | 'color' | 'glassmorphism';
  backgroundColor: string;
  startPercentage: number;
  endPercentage: number;
}

const POS = {
  left: 'text-left max-w-2xl mr-auto',
  center: 'text-center max-w-5xl mx-auto',
  right: 'text-right max-w-2xl ml-auto',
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

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor ?? '#FFFFFF';

  const primary = slice.primary as Record<string, unknown>;
  const lottieFile = primary.lottie_file as { url?: string } | undefined;
  const lottiePath = lottieFile?.url ?? null;

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const lottieRef = useRef<HTMLDivElement>(null);
  const lottieInstanceRef = useRef<AnimationItem | null>(null);
  const [totalFrames, setTotalFrames] = useState(100);
  const [isReady, setIsReady] = useState(false);

  const sections = useMemo<TextSection[]>(() => {
    const items = primary.text_items as Array<Record<string, unknown>> | undefined;
    if (!items?.length) return [];
    return items.map((item) => ({
      subtitle: (item.subtitle as RichTextField) ?? [],
      title: (item.title as RichTextField) ?? [],
      description: (item.description as RichTextField) ?? [],
      horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') ?? 'center',
      yPosition: 50 - ((item.y_position as number) ?? 0) / 2,
      textColor: (item.text_color as string) ?? mainColor,
      backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') ?? 'transparent',
      backgroundColor: (item.background_color as string) ?? '#000000',
      startPercentage: (item.start_percentage as number) ?? 0,
      endPercentage: (item.end_percentage as number) ?? 25,
    }));
  }, [primary.text_items, mainColor]);

  useEffect(() => {
    if (!lottieRef.current || lottieInstanceRef.current) return;
    if (!lottiePath) {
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
          currentAnim.goToAndStop(currentAnim.totalFrames - 1, true);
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
  }, [lottiePath]);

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
            const frame = Math.floor((1 - self.progress) * (totalFrames - 1));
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
              className={`w-full px-8 py-6 rounded-2xl ${POS[s.horizontalPosition]} ${BG[s.backgroundType]}`}
              style={{
                color: s.textColor,
                backgroundColor:
                  s.backgroundType === 'color' && s.backgroundColor
                    ? `${s.backgroundColor}B3`
                    : undefined,
                textShadow: '0 1px 2px rgba(0, 0, 0, 0.5)',
              }}
            >
              {isFilled.richText(s.subtitle) && (
                <RichText
                  field={s.subtitle}
                  config={{
                    textColor: s.textColor,
                    textAlign: ALIGN[s.horizontalPosition],
                    animated: false,
                    headingFont: 'font-averia-serif-libre',
                    bodyFont: 'font-averia-serif-libre',
                    sizeMode: 'display',
                  }}
                />
              )}
              {isFilled.richText(s.title) && (
                <RichText
                  field={s.title}
                  config={{
                    textColor: s.textColor,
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
                    textColor: s.textColor,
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
