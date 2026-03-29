'use client';

import { FC, useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { Content, RichTextField, isFilled } from '@prismicio/client';
import { SliceComponentProps } from '@prismicio/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import lottie, { AnimationItem } from 'lottie-web';
import RichText from '@/components/RichText';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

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
const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;
const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor ?? '#FFFFFF';
  const lottieUrl = ((slice.primary as Record<string, unknown>).lottie_file as { url?: string } | undefined)?.url;

  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const lottieContainerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<AnimationItem | null>(null);
  const lastFrameRef = useRef(-1);
  // Incremented inside DOMLoaded callback to signal readiness without synchronous setState in effect body
  const [loadCount, setLoadCount] = useState(0);

  const sections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items.map((item) => ({
      subtitle: item.subtitle ?? [],
      title: item.title ?? [],
      description: item.description ?? [],
      horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') ?? 'center',
      yPosition: 50 - (item.y_position ?? 0) / 2,
      textColor: item.text_color ?? mainColor,
      backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') ?? 'transparent',
      backgroundColor: item.background_color ?? '#000000',
      startPercentage: item.start_percentage ?? 0,
      endPercentage: item.end_percentage ?? 25,
    }));
  }, [slice.primary.text_items, mainColor]);

  useEffect(() => {
    if (!lottieUrl || !lottieContainerRef.current) return;
    if (animationRef.current) animationRef.current.destroy();

    const anim = lottie.loadAnimation({
      container: lottieContainerRef.current,
      renderer: 'svg',
      loop: false,
      autoplay: false,
      path: lottieUrl,
      rendererSettings: { preserveAspectRatio: 'xMidYMid slice' },
    });

    animationRef.current = anim;
    anim.addEventListener('DOMLoaded', () => {
      anim.goToAndStop(anim.totalFrames - 1, true);
      lastFrameRef.current = anim.totalFrames - 1;
      setLoadCount((c) => c + 1);
    });

    return () => {
      anim.destroy();
      animationRef.current = null;
    };
  }, [lottieUrl]);

  const scrubToProgress = useCallback((progress: number) => {
    const anim = animationRef.current;
    if (!anim || anim.totalFrames <= 0) return;
    const frame = Math.round((1 - progress) * (anim.totalFrames - 1));
    if (frame === lastFrameRef.current) return;
    lastFrameRef.current = frame;
    anim.goToAndStop(frame, true);
  }, []);

  const lottieLoaded = lottieUrl ? loadCount > 0 : true;

  useGSAP(
    () => {
      const container = containerRef.current;
      const inner = innerRef.current;
      if (!container || !inner || !lottieLoaded) return;

      const textEls = Array.from(inner.querySelectorAll<HTMLDivElement>('.seq-text'));

      textEls.forEach((el, i) => {
        const startsAtZero = sections[i]?.startPercentage === 0;
        gsap.set(el, { autoAlpha: startsAtZero ? 1 : 0 });
        el.style.filter = startsAtZero ? 'none' : 'blur(2px)';
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: 'bottom bottom',
          pin: inner,
          pinSpacing: false,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => scrubToProgress(self.progress),
        },
      });

      sections.forEach((section, i) => {
        const el = textEls[i];
        if (!el) return;

        const start = section.startPercentage;
        const end = section.endPercentage;
        const range = end - start;
        const fadeInDur = range * 0.45;
        const fadeOutDur = range * 0.45;

        const applyBlur = () => {
          const opacity = gsap.getProperty(el, 'opacity') as number;
          const blur = (1 - opacity) * 2;
          el.style.filter = blur < 0.05 ? 'none' : `blur(${blur.toFixed(1)}px)`;
        };

        if (start > 0) {
          tl.to(el, { autoAlpha: 1, duration: fadeInDur, ease: 'power2.out', onUpdate: applyBlur }, start);
        }
        tl.to(el, { autoAlpha: 0, duration: fadeOutDur, ease: 'power2.in', onUpdate: applyBlur }, end - fadeOutDur);
      });

      tl.to({}, { duration: 0.001 }, 100);

      return () => { tl.kill(); };
    },
    {
      scope: containerRef,
      dependencies: [sections, lottieLoaded, scrubToProgress],
    },
  );

  const sectionVh = Math.max(300, sections.length * 150);

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative w-full bg-black"
      style={{ minHeight: `${sectionVh}vh` }}
      role="region"
      aria-label="Animated sequence"
    >
      <div ref={innerRef} className="w-full overflow-hidden bg-black" style={{ height: '100dvh' }}>
        <div
          ref={lottieContainerRef}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover z-10"
          style={{ transform: 'translateZ(0)' }}
        />

        {sections.length > 0 && (
          <div className="absolute inset-0 z-20 pointer-events-none">
            {sections.map((s, i) => (
              <div
                key={i}
                className={`absolute inset-x-0 flex ${JUSTIFY[s.horizontalPosition]}`}
                style={{ top: `${s.yPosition}%`, transform: 'translateY(-50%)' }}
              >
                <div
                  className={`seq-text w-full px-8 py-6 rounded-2xl ${POS[s.horizontalPosition]} ${BG[s.backgroundType]}`}
                  style={{
                    opacity: s.startPercentage === 0 ? 1 : 0,
                    visibility: s.startPercentage === 0 ? 'visible' : 'hidden',
                    filter: s.startPercentage === 0 ? 'none' : 'blur(2px)',
                    color: s.textColor,
                    backgroundColor:
                      s.backgroundType === 'color' && s.backgroundColor
                        ? `${s.backgroundColor}B3`
                        : undefined,
                    textShadow: '0 0.5px 0.75px rgba(0, 0, 0, 0.57)',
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
        )}
      </div>
    </section>
  );
};

export default Sequence;
