"use client";

import { FC, useRef, useEffect, useState, useCallback } from "react";
import { gsap } from "gsap";

const WEIGHT = 0.03;

const ScrollProgressBar: FC<{
  color?: string;
  backgroundColor?: string;
  height?: number;
  width?: number;
}> = ({ color = "#fff", backgroundColor = "rgba(255,255,255,0.2)", height = 150, width = 2 }) => {
  const barRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const sections = useRef(new Map<string, { start: number; end: number; items: number }>());
  const active = useRef<{ id: string; idx: number; items: number } | null>(null);

  const getProgress = useCallback(() => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const scroll = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    const list = [...sections.current.entries()].sort((a, b) => a[1].start - b[1].start);

    if (!list.length) return scroll;

    let total = 0, pos = 0, last = 0, found = false;

    for (const [id, s] of list) {
      const gap = Math.max(0, s.start - last);
      const range = Math.max(s.end - s.start, s.items * WEIGHT);
      total += gap + range;

      if (!found) {
        if (active.current?.id === id) {
          pos += gap + (active.current.items > 1 ? active.current.idx / (active.current.items - 1) : 0) * range;
          found = true;
        } else if (scroll < s.start) {
          pos += scroll - last;
          found = true;
        } else if (scroll >= s.end) {
          pos += gap + range;
        } else {
          pos += gap + ((scroll - s.start) / Math.max(0.001, s.end - s.start)) * range;
          found = true;
        }
      }
      last = s.end;
    }

    total += Math.max(0, 1 - last);
    if (!found) pos += scroll - last;

    return total > 0 ? pos / total : scroll;
  }, []);

  const update = useCallback(() => {
    if (!barRef.current) return;
    gsap.to(barRef.current, { scaleY: Math.min(Math.max(getProgress(), 0), 1), duration: 0.2, ease: "power2.out", overwrite: true });
  }, [getProgress]);

  useEffect(() => {
    if (!barRef.current) return;
    gsap.set(barRef.current, { scaleY: 0, transformOrigin: "top" });

    const onLoader = () => setReady(true);
    const onProgress = (e: CustomEvent) => {
      const d = e.detail;
      sections.current.set(d.id, { start: d.sectionStart, end: d.sectionEnd, items: d.totalItems });
      active.current = d.isActive ? { id: d.id, idx: d.currentIndex, items: d.totalItems } : null;
      update();
    };
    const onLeave = () => { active.current = null; setTimeout(update, 50); };
    const onScroll = () => { if (!active.current) requestAnimationFrame(update); };

    window.addEventListener("loader:complete", onLoader);
    window.addEventListener("pinnedscroll:progress", onProgress as EventListener);
    window.addEventListener("pinnedscroll:leave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("loader:complete", onLoader);
      window.removeEventListener("pinnedscroll:progress", onProgress as EventListener);
      window.removeEventListener("pinnedscroll:leave", onLeave);
      window.removeEventListener("scroll", onScroll);
    };
  }, [update]);

  return (
    <div
      className="fixed z-[var(--z-overlay)] pointer-events-none transition-opacity duration-300 left-4 md:left-[50px]"
      style={{ top: "50%", transform: "translateY(-50%)", width, height, backgroundColor, borderRadius: width, opacity: ready ? 1 : 0 }}
    >
      <div ref={barRef} className="absolute inset-0 origin-top" style={{ backgroundColor: color, borderRadius: width }} />
    </div>
  );
};

export default ScrollProgressBar;
