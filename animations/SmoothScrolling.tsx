'use client';

import { useLayoutEffect, useRef, useCallback, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import useWindowSize from '@/hooks/useWindowSize';
import { getSavedScrollPosition } from '@/utils/scrollRestoration';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface WindowWithLenis extends Window {
    lenis?: Lenis;
}

const SmoothScroller = () => {
    const lenisRef = useRef<Lenis | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const { isTablet } = useWindowSize();
    const pathname = usePathname();
    const prevPathRef = useRef(pathname);
    const firstRender = useRef(true);

    const initLenis = useCallback(() => {
        if (lenisRef.current) return;
        lenisRef.current = new Lenis({
            duration: 1.2,
            easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            wheelMultiplier: isTablet ? 0.8 : 1,
            touchMultiplier: isTablet ? 1 : 1.2,
            smoothWheel: true,
            syncTouch: true,
            syncTouchLerp: 0.075,
            lerp: isTablet ? 0.12 : 0.1
        });
        (window as WindowWithLenis).lenis = lenisRef.current;

        const raf = (time: number) => {
            lenisRef.current?.raf(time);
            rafIdRef.current = requestAnimationFrame(raf);
        };
        rafIdRef.current = requestAnimationFrame(raf);
    }, [isTablet]);

    const destroyLenis = useCallback(() => {
        if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
        lenisRef.current?.destroy();
        lenisRef.current = null;
        if (typeof window !== 'undefined') (window as WindowWithLenis).lenis = undefined;
    }, []);

    useLayoutEffect(() => {
        initLenis();
        return destroyLenis;
    }, [initLenis, destroyLenis]);

    useLayoutEffect(() => {
        if (lenisRef.current) {
            destroyLenis();
            initLenis();
        }
    }, [isTablet, destroyLenis, initLenis]);

    const restoreScroll = useCallback((path: string) => {
        const saved = getSavedScrollPosition(path);
        if (saved && saved > 0) {
            setTimeout(() => {
                lenisRef.current?.scrollTo(saved, { immediate: true });
                ScrollTrigger.refresh();
            }, 200);
            return true;
        }
        return false;
    }, []);

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            restoreScroll(pathname);
            return;
        }

        if (pathname !== prevPathRef.current) {
            if (!restoreScroll(pathname)) {
                lenisRef.current?.scrollTo(0, { immediate: true });
            }
        }
        prevPathRef.current = pathname;

        const t1 = setTimeout(() => { lenisRef.current?.resize(); ScrollTrigger.refresh(); }, 100);
        const t2 = setTimeout(() => { lenisRef.current?.resize(); ScrollTrigger.refresh(); }, 500);
        return () => { clearTimeout(t1); clearTimeout(t2); };
    }, [pathname, restoreScroll]);

    useEffect(() => {
        const onLoaderComplete = () => restoreScroll(pathname);
        window.addEventListener('loader:complete', onLoaderComplete);
        return () => window.removeEventListener('loader:complete', onLoaderComplete);
    }, [pathname, restoreScroll]);

    useEffect(() => {
        const observer = new ResizeObserver(() => {
            lenisRef.current?.resize();
            ScrollTrigger.refresh();
        });
        if (document.body) observer.observe(document.body);
        return () => observer.disconnect();
    }, []);

    return null;
};

export default SmoothScroller;
