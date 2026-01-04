"use client";

import { FC, useRef, useEffect, useState, useCallback } from "react";
import { gsap } from "gsap";

interface ScrollProgressBarProps {
  color?: string;
  backgroundColor?: string;
  height?: number;
  width?: number;
  left?: number;
}

interface ProgressEvent {
  id: string;
  currentIndex: number;
  totalItems: number;
  sectionStart: number;
  sectionEnd: number;
  isActive: boolean;
}

interface SectionInfo {
  sectionStart: number;
  sectionEnd: number;
  totalItems: number;
}

const MIN_PROGRESS_PER_ITEM = 0.03;

const ScrollProgressBar: FC<ScrollProgressBarProps> = ({
  color = "#ffffff",
  backgroundColor = "rgba(255, 255, 255, 0.2)",
  height = 150,
  width = 2,
  left = 50,
}) => {
  const progressRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [loaderComplete, setLoaderComplete] = useState(false);
  const pinnedDataRef = useRef<ProgressEvent | null>(null);
  const sectionsRef = useRef<Map<string, SectionInfo>>(new Map());
  const rafRef = useRef<number | null>(null);

  const getScrollProgress = useCallback(() => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const currentScroll = window.scrollY;
    return maxScroll > 0 ? currentScroll / maxScroll : 0;
  }, []);

  const calculateVirtualProgress = useCallback(() => {
    const scrollProgress = getScrollProgress();
    const pinnedData = pinnedDataRef.current;
    const sections = Array.from(sectionsRef.current.values())
      .sort((a, b) => a.sectionStart - b.sectionStart);

    if (sections.length === 0) return scrollProgress;

    let virtualTotal = 0;
    let virtualPosition = 0;
    let lastEnd = 0;
    let foundCurrent = false;

    for (const section of sections) {
      const actualRange = section.sectionEnd - section.sectionStart;
      const weightedRange = Math.max(actualRange, section.totalItems * MIN_PROGRESS_PER_ITEM);
      const gapBefore = Math.max(0, section.sectionStart - lastEnd);

      virtualTotal += gapBefore + weightedRange;

      if (!foundCurrent) {
        if (pinnedData?.isActive) {
          virtualPosition += gapBefore;
          const internalProgress = section.totalItems > 1 ? pinnedData.currentIndex / (section.totalItems - 1) : 0;
          virtualPosition += internalProgress * weightedRange;
          foundCurrent = true;
        } else if (scrollProgress < section.sectionStart) {
          virtualPosition += scrollProgress - lastEnd;
          foundCurrent = true;
        } else if (scrollProgress >= section.sectionEnd) {
          virtualPosition += gapBefore + weightedRange;
        } else {
          virtualPosition += gapBefore;
          const progressInSection = actualRange > 0 ? (scrollProgress - section.sectionStart) / actualRange : 0;
          virtualPosition += progressInSection * weightedRange;
          foundCurrent = true;
        }
      }

      lastEnd = section.sectionEnd;
    }

    virtualTotal += Math.max(0, 1 - lastEnd);

    if (!foundCurrent && scrollProgress > lastEnd) {
      virtualPosition += scrollProgress - lastEnd;
    }

    return virtualTotal > 0 ? virtualPosition / virtualTotal : scrollProgress;
  }, [getScrollProgress]);

  const updateProgress = useCallback(() => {
    if (!progressRef.current) return;

    const progress = calculateVirtualProgress();

    gsap.to(progressRef.current, {
      scaleY: Math.min(Math.max(progress, 0), 1),
      duration: 0.25,
      ease: "power2.out",
      overwrite: true,
    });
  }, [calculateVirtualProgress]);

  useEffect(() => {
    if (!progressRef.current || !containerRef.current) return;

    gsap.set(progressRef.current, { scaleY: 0, transformOrigin: "top center" });

    const handleLoaderComplete = () => setLoaderComplete(true);
    window.addEventListener('loader:complete', handleLoaderComplete);

    const showTimeout = setTimeout(() => setIsVisible(true), 100);
    const initTimeout = setTimeout(updateProgress, 300);

    const handlePinnedProgress = (e: CustomEvent<ProgressEvent>) => {
      const data = e.detail;
      sectionsRef.current.set(data.id, {
        sectionStart: data.sectionStart,
        sectionEnd: data.sectionEnd,
        totalItems: data.totalItems,
      });
      pinnedDataRef.current = data;
      updateProgress();
    };

    const handlePinnedLeave = () => {
      pinnedDataRef.current = null;
      setTimeout(updateProgress, 50);
    };

    window.addEventListener('pinnedscroll:progress', handlePinnedProgress as EventListener);
    window.addEventListener('pinnedscroll:leave', handlePinnedLeave as EventListener);

    const onScroll = () => {
      if (pinnedDataRef.current?.isActive) return;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(updateProgress);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateProgress);

    return () => {
      clearTimeout(showTimeout);
      clearTimeout(initTimeout);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('loader:complete', handleLoaderComplete);
      window.removeEventListener('pinnedscroll:progress', handlePinnedProgress as EventListener);
      window.removeEventListener('pinnedscroll:leave', handlePinnedLeave as EventListener);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateProgress);
    };
  }, [updateProgress]);

  return (
    <div
      ref={containerRef}
      className="fixed z-[100] pointer-events-none transition-opacity duration-300"
      style={{
        left: `${left}px`,
        top: "50%",
        transform: "translateY(-50%)",
        width: `${width}px`,
        height: `${height}px`,
        backgroundColor,
        borderRadius: `${width}px`,
        opacity: isVisible && loaderComplete ? 1 : 0,
      }}
    >
      <div
        ref={progressRef}
        className="absolute top-0 left-0 w-full origin-top"
        style={{
          height: `${height}px`,
          backgroundColor: color,
          borderRadius: `${width}px`,
          transform: "scaleY(0)",
        }}
      />
    </div>
  );
};

export default ScrollProgressBar;
