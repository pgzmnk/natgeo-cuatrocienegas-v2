'use client';

import { FC, useRef, useState, useMemo, useEffect, useCallback } from "react";
import { Content, RichTextField, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { createSplitTextWithMask, cleanupSplitText } from '@/utils/splitTextUtils';
import type { SplitTextInstance } from '@/utils/splitTextUtils';
import { Icon } from '@iconify/react';
import { getSequenceStrings } from '@/utils/sequenceLocalization';
import type { SimpleLocale } from '@/i18n';
import RichText from '@/components/RichText';
import Image from 'next/image';
import usePinnedScroll from '@/hooks/usePinnedScroll';
import useHydrationReady from '@/hooks/useHydrationReady';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

export type SequenceProps = SliceComponentProps<Content.SequenceSlice>;

interface TextSection {
  startPercentage: number;
  endPercentage: number;
  subtitle: RichTextField;
  title: RichTextField;
  description: RichTextField;
  horizontalPosition: 'left' | 'center' | 'right';
  yPosition: number;
  textColor?: string;
  textSize: 'small' | 'medium' | 'large';
  backgroundType: 'transparent' | 'color' | 'glassmorphism';
  backgroundColor?: string;
}

interface ImageData { id: number; url: string; filename: string; bucketImagePath: string; }

const POSITION_CLASSES = { left: "text-left max-w-2xl mr-auto", center: "text-center max-w-5xl mx-auto", right: "text-right max-w-2xl ml-auto" };
const BG_CLASSES = { transparent: "", color: "backdrop-blur-sm", glassmorphism: "bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl" };
const ALIGN_MAP = { left: 'text-left' as const, center: 'text-center' as const, right: 'text-right' as const };
const ANIMATION = { EXIT: 0.6, ENTRY: 0.8, FADE_OUT: 0.8 };

const getImageUrl = (path: string) => `/api/image?bucketPath=${encodeURIComponent(path)}`;

const Sequence: FC<SequenceProps> = ({ slice, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || '#FFFFFF';
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const imageElementsRef = useRef<HTMLDivElement[]>([]);
  const textElementsRef = useRef<HTMLDivElement[]>([]);
  const splitInstancesRef = useRef<SplitTextInstance[]>([]);
  const textLinesRef = useRef<HTMLElement[][]>([]);
  const imageProxyRef = useRef({ frame: 0 });
  const lastFrameRef = useRef(0);
  const hasCompletedRef = useRef(false);

  const endFadeOut = slice.primary.end_fade_out as boolean || false;
  const bucketPath = slice.primary.s3_bucket_url as string || '';
  const showScrollIndicatorProp = slice.primary.show_scroll_indicator ?? true;
  const backgroundType = slice.primary.background_type as string || 'color';
  const backgroundColor = slice.primary.background_color as string || '#000000';
  const backgroundImage = slice.primary.background_image;

  const [imageList, setImageList] = useState<ImageData[]>([]);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isFullyLoaded, setIsFullyLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showScrollIndicator, setShowScrollIndicator] = useState(true);

  const [locale] = useState<SimpleLocale>(() => {
    if (typeof window === 'undefined') return 'en';
    return document.documentElement.lang.startsWith('es') ? 'es' : 'en';
  });

  const textSections = useMemo<TextSection[]>(() => {
    const items = slice.primary.text_items;
    if (!items?.length) return [];
    return items.map((item) => ({
      startPercentage: item.start_percentage || 0,
      endPercentage: item.end_percentage || 100,
      subtitle: item.subtitle || [],
      title: item.title || [],
      description: item.description || [],
      horizontalPosition: (item.horizontal_position as 'left' | 'center' | 'right') || 'center',
      yPosition: 50 - ((item.y_position || 0) / 2),
      textColor: item.text_color || mainColor,
      textSize: (item.text_size as 'small' | 'medium' | 'large') || 'medium',
      backgroundType: (item.background_type as 'transparent' | 'color' | 'glassmorphism') || 'transparent',
      backgroundColor: item.background_color || '#000000'
    })).sort((a, b) => a.startPercentage - b.startPercentage);
  }, [slice.primary.text_items, mainColor]);

  const totalFrames = imageList.length;
  const enableSnapping = textSections.length > 0;
  const totalSections = enableSnapping ? (endFadeOut ? textSections.length + 1 : textSections.length) : 0;
  const isHydrated = useHydrationReady(isFullyLoaded);

  useEffect(() => {
    if (!bucketPath) return;

    fetch(`/api/images?bucketPath=${encodeURIComponent(bucketPath)}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data?.length) {
          setImageList(data.data);
        } else {
          setLoadError(data.message || 'Failed to fetch images');
        }
      })
      .catch(err => setLoadError(err.message));
  }, [bucketPath]);

  useEffect(() => {
    if (!imageList.length) return;

    let loadedCount = 0;
    const totalCount = Math.min(imageList.length, 20);
    const imagesToPreload = imageList.slice(0, totalCount);

    const updateProgress = () => {
      loadedCount++;
      const progress = Math.round((loadedCount / totalCount) * 100);
      setLoadProgress(progress);

      if (loadedCount >= totalCount) {
        setIsFullyLoaded(true);
      }
    };

    imagesToPreload.forEach((image) => {
      const img = new window.Image();
      img.onload = updateProgress;
      img.onerror = updateProgress;
      img.src = getImageUrl(image.bucketImagePath);
    });
  }, [imageList]);

  useEffect(() => {
    if (isFullyLoaded) return;

    const preventScroll = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const preventKeys = (e: KeyboardEvent) => {
      const keys = ['ArrowUp', 'ArrowDown', 'Space', 'PageUp', 'PageDown', 'Home', 'End'];
      if (keys.includes(e.key)) {
        e.preventDefault();
      }
    };

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    window.addEventListener('wheel', preventScroll, { passive: false });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('keydown', preventKeys);

    const lenis = (window as unknown as { lenis?: { stop: () => void; start: () => void } }).lenis;
    if (lenis) lenis.stop();

    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('keydown', preventKeys);
      if (lenis) lenis.start();
    };
  }, [isFullyLoaded]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleScroll = () => setShowScrollIndicator(window.scrollY <= 100);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const updateImages = useCallback((frame: number) => {
    const clampedFrame = Math.round(Math.max(0, Math.min(totalFrames - 1, frame)));
    lastFrameRef.current = clampedFrame;
    imageElementsRef.current.forEach((el, i) => {
      if (el) gsap.set(el, { opacity: i === clampedFrame ? 1 : 0 });
    });
  }, [totalFrames]);

  const navigate = useCallback((targetIndex: number, fromIndex: number, onComplete?: () => void) => {
    const textElements = textElementsRef.current;
    const textLines = textLinesRef.current;
    const isFadeOut = targetIndex === textSections.length;
    const direction = targetIndex > fromIndex ? 1 : -1;

    const tl = gsap.timeline({ onComplete });

    if (fromIndex >= 0 && fromIndex < textElements.length && textLines[fromIndex]?.length) {
      tl.to(textLines[fromIndex], { yPercent: direction === 1 ? -110 : 110, duration: ANIMATION.EXIT, ease: 'power2.in', stagger: 0.04 }, 0);
      tl.to(textElements[fromIndex], { opacity: 0, duration: 0.4 }, 0);
      tl.set(textElements[fromIndex], { visibility: 'hidden' }, ANIMATION.EXIT);
    }

    if (isFadeOut) {
      const lastSection = textSections[textSections.length - 1];
      if (lastSection) {
        const lastFrame = Math.floor((lastSection.endPercentage / 100) * (totalFrames - 1));
        tl.to(imageProxyRef.current, { frame: lastFrame, duration: 0.6, ease: 'power2.out', onUpdate: () => updateImages(imageProxyRef.current.frame) }, 0);
      }
      tl.to(innerRef.current, { opacity: 0, duration: ANIMATION.FADE_OUT, ease: 'power1.out' }, 0.3);
      hasCompletedRef.current = true;
    } else if (targetIndex >= 0 && targetIndex < textElements.length) {
      const newEl = textElements[targetIndex];
      const newLines = textLines[targetIndex];
      if (newEl && newLines?.length) {
        tl.set(newEl, { visibility: 'visible', zIndex: 1 }, ANIMATION.EXIT);
        tl.to(newEl, { opacity: 1, duration: 0.3 }, ANIMATION.EXIT);
        tl.fromTo(newLines, { yPercent: 110 }, { yPercent: 0, duration: ANIMATION.ENTRY, stagger: 0.08, ease: 'power2.out' }, ANIMATION.EXIT);
      }

      const section = textSections[targetIndex];
      if (section) {
        const midFrame = Math.floor(((section.startPercentage + section.endPercentage) / 200) * (totalFrames - 1));
        tl.to(imageProxyRef.current, { frame: midFrame, duration: 1, ease: 'power2.inOut', onUpdate: () => updateImages(imageProxyRef.current.frame) }, 0);
      }
    }
  }, [textSections, totalFrames, updateImages]);

  const jumpToSection = useCallback((index: number) => {
    const textElements = textElementsRef.current;
    const textLines = textLinesRef.current;

    textElements.forEach((el, i) => {
      if (!el) return;
      if (i === index) {
        gsap.set(el, { opacity: 1, visibility: 'visible', zIndex: 1 });
        if (textLines[i]?.length) gsap.set(textLines[i], { yPercent: 0 });
      } else {
        gsap.set(el, { opacity: 0, visibility: 'hidden', zIndex: 0 });
        if (textLines[i]?.length) gsap.set(textLines[i], { yPercent: 110 });
      }
    });

    if (textSections[index]) {
      const section = textSections[index];
      const frame = Math.floor(((section.startPercentage + section.endPercentage) / 200) * (totalFrames - 1));
      imageProxyRef.current.frame = frame;
      updateImages(frame);
    }
  }, [textSections, totalFrames, updateImages]);

  const { currentIndex, setCurrentIndex, setAnimating } = usePinnedScroll({
    containerRef,
    innerRef,
    totalItems: totalSections,
    onNavigate: (idx) => {
      setAnimating(true);
      navigate(idx, currentIndex.current, () => setAnimating(false));
      setCurrentIndex(idx);
    },
    onEnter: () => {
      hasCompletedRef.current = false;
      gsap.set(innerRef.current, { opacity: 1 });
      imageProxyRef.current.frame = 0;
      updateImages(0);
      setCurrentIndex(0);
      jumpToSection(0);
    },
    onLeave: () => {},
    onEnterBack: () => {
      hasCompletedRef.current = false;
      gsap.set(innerRef.current, { opacity: 1 });
      const lastIdx = textSections.length - 1;
      const section = textSections[lastIdx];
      if (section) {
        const frame = Math.floor((section.endPercentage / 100) * (totalFrames - 1));
        imageProxyRef.current.frame = frame;
        updateImages(frame);
      }
      setCurrentIndex(lastIdx);
      jumpToSection(lastIdx);
    },
    onLeaveBack: () => {
      imageProxyRef.current.frame = 0;
      updateImages(0);
      gsap.set(innerRef.current, { opacity: 1 });
    },
    enabled: isHydrated && enableSnapping && totalSections > 0,
  });

  useGSAP(() => {
    if (!isHydrated || !enableSnapping) return;

    const textElements = Array.from(innerRef.current?.querySelectorAll<HTMLDivElement>('.text-section-item') || []);
    textElementsRef.current = textElements;
    splitInstancesRef.current = [];
    textLinesRef.current = [];

    textElements.forEach((el, index) => {
      gsap.set(el, { autoAlpha: 0, visibility: 'hidden', zIndex: 0 });
      el.querySelectorAll('.split-line-mask').forEach(mask => mask.remove());

      const allLines: HTMLElement[] = [];
      el.querySelectorAll('h1, h2, h3, h4, h5, h6, p').forEach(textEl => {
        const split = createSplitTextWithMask(textEl as HTMLElement);
        splitInstancesRef.current.push(split);
        allLines.push(...split.lines);
      });

      textLinesRef.current[index] = allLines;
      gsap.set(allLines, { yPercent: 110 });
    });

    const initialFrame = hasCompletedRef.current ? lastFrameRef.current : 0;
    imageElementsRef.current.forEach((el, i) => {
      if (el) gsap.set(el, { opacity: i === initialFrame ? 1 : 0 });
    });

    ScrollTrigger.refresh();

    return () => cleanupSplitText(containerRef.current!, splitInstancesRef.current);
  }, { scope: containerRef, dependencies: [isHydrated, enableSnapping] });

  useGSAP(() => {
    if (!isHydrated || enableSnapping) return;

    const st = ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.3,
      pin: innerRef.current,
      pinSpacing: false,
      onUpdate: (self) => updateImages(self.progress * (totalFrames - 1)),
    });

    return () => st.kill();
  }, { scope: containerRef, dependencies: [isHydrated, enableSnapping, totalFrames] });

  const isLoading = !isFullyLoaded && !loadError;

  return (
    <section
      ref={containerRef}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="relative w-full"
      style={{ height: '200vh', backgroundColor, isolation: 'isolate' }}
    >
      <div ref={innerRef} className="w-full overflow-hidden z-0" style={{ backgroundColor, height: '100dvh' }}>
        {backgroundType === 'image' && backgroundImage && 'url' in backgroundImage && backgroundImage.url && (
          <div className="absolute inset-0 w-full h-full z-0">
            <Image src={backgroundImage.url} alt="" fill className="object-cover" priority quality={90} />
          </div>
        )}

        <div className="absolute inset-0 w-full h-full z-10">
          {imageList.map((image, index) => (
            <div key={image.id} ref={el => { if (el) imageElementsRef.current[index] = el; }} className="sequence-image absolute inset-0 w-full h-full opacity-0">
              <Image src={getImageUrl(image.bucketImagePath)} alt={image.filename} fill className="object-cover" priority={index === 0} quality={90} sizes="100vw" />
            </div>
          ))}
        </div>

        {loadError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-50 p-8" style={{ backgroundColor }}>
            <h2 className="text-red-500 text-xl font-bold mb-4">Error Loading Sequence</h2>
            <p className="text-white mb-4">{loadError}</p>
          </div>
        )}

        {isLoading && (
          <div className="fixed inset-0 flex flex-col items-center justify-center z-[100]" style={{ backgroundColor }}>
            <div className="w-48 sm:w-64 md:w-80">
              <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${loadProgress}%` }}
                />
              </div>
              <p className="text-white/70 text-sm font-inter mt-4 text-center">
                {loadProgress < 100 ? `${loadProgress}%` : 'Initializing...'}
              </p>
            </div>
          </div>
        )}

        {textSections.length > 0 && (
          <div className={`absolute inset-0 z-20 p-8 pointer-events-none ${!isHydrated ? 'opacity-0 invisible' : ''}`}>
            {textSections.map((section, index) => (
              <div
                key={index}
                className={`absolute inset-x-0 flex justify-${section.horizontalPosition} pointer-events-none px-6 md:px-10 lg:px-16 overflow-hidden`}
                style={{ top: `${section.yPosition}%`, transform: 'translateY(-50%)' }}
              >
                <div
                  className={`text-section-item w-full px-8 py-6 rounded-2xl opacity-0 invisible ${POSITION_CLASSES[section.horizontalPosition]} ${BG_CLASSES[section.backgroundType]}`}
                  data-section-index={index}
                  style={{ color: section.textColor || '#FFFFFF', backgroundColor: section.backgroundType === 'color' && section.backgroundColor ? `${section.backgroundColor}B3` : undefined, overflow: 'hidden' }}
                >
                  {isFilled.richText(section.subtitle) && <RichText field={section.subtitle} config={{ textColor: section.textColor, textAlign: ALIGN_MAP[section.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre' }} />}
                  {isFilled.richText(section.title) && <RichText field={section.title} config={{ textColor: section.textColor, textAlign: ALIGN_MAP[section.horizontalPosition], animated: false, headingFont: 'font-bamba-bold', bodyFont: 'font-bamba-bold' }} />}
                  {isFilled.richText(section.description) && <RichText field={section.description} config={{ textColor: section.textColor, textAlign: ALIGN_MAP[section.horizontalPosition], animated: false, headingFont: 'font-averia-serif-libre', bodyFont: 'font-averia-serif-libre', maxWidth: '100%' }} />}
                </div>
              </div>
            ))}
          </div>
        )}

        {showScrollIndicatorProp && showScrollIndicator && isFullyLoaded && !loadError && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <div className="flex flex-col items-center gap-2">
              <Icon icon="guidance:down-arrow" className="text-white animate-bounce" width="32" height="32" />
              <span className="text-white text-sm font-averia-serif-libre tracking-wide">{getSequenceStrings(locale).scrollMore}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default Sequence;
