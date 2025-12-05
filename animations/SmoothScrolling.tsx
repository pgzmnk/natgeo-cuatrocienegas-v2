'use client';

import { useLayoutEffect, useRef, useCallback, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import useWindowSize from '@/hooks/useWindowSize';

if (typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
}

interface WindowWithLenis extends Window {
    lenis?: Lenis;
}

const SmoothScroller = () => {
    const lenisRef = useRef<Lenis | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const { isTablet } = useWindowSize();
    const pathname = usePathname();

    const initializeLenis = useCallback(() => {
        if (lenisRef.current) return;

        lenisRef.current = new Lenis({
            duration: 1.2,
            easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            wheelMultiplier: isTablet ? 0.8 : 1,
            touchMultiplier: isTablet ? 1 : 1.2,
            infinite: false,
            smoothWheel: true,
            syncTouch: true,
            syncTouchLerp: 0.075,
            lerp: isTablet ? 0.12 : 0.1
        });

        if (typeof window !== 'undefined') {
            (window as WindowWithLenis).lenis = lenisRef.current;
        }

        // RAF loop for Lenis animation (without ScrollTrigger sync)
        const raf = (time: number) => {
            lenisRef.current?.raf(time);
            rafIdRef.current = requestAnimationFrame(raf);
        };
        rafIdRef.current = requestAnimationFrame(raf);

    }, [isTablet]);

    const destroyLenis = useCallback(() => {
        if (rafIdRef.current) {
            cancelAnimationFrame(rafIdRef.current);
            rafIdRef.current = null;
        }
        if (lenisRef.current) {
            lenisRef.current.destroy();
            lenisRef.current = null;
        }
        if (typeof window !== 'undefined') {
            (window as WindowWithLenis).lenis = undefined;
        }
    }, []);

    useLayoutEffect(() => {
        initializeLenis();
        return destroyLenis;
    }, [initializeLenis, destroyLenis]);

    useLayoutEffect(() => {
        if (lenisRef.current) {
            destroyLenis();
            initializeLenis();
        }
    }, [isTablet, destroyLenis, initializeLenis]);

    useEffect(() => {
        if (lenisRef.current) {
            lenisRef.current.scrollTo(0, { immediate: true });
        }

        const timeouts: NodeJS.Timeout[] = [];
        timeouts.push(setTimeout(() => {
            lenisRef.current?.resize();
            ScrollTrigger.refresh();
        }, 100));
        timeouts.push(setTimeout(() => {
            lenisRef.current?.resize();
            ScrollTrigger.refresh();
        }, 500));

        return () => {
            timeouts.forEach(timeout => clearTimeout(timeout));
        };
    }, [pathname]);

    useEffect(() => {
        const resizeObserver = new ResizeObserver(() => {
            lenisRef.current?.resize();
            ScrollTrigger.refresh();
        });

        if (document.body) {
            resizeObserver.observe(document.body);
        }

        return () => {
            resizeObserver.disconnect();
        };
    }, []);

    return null;
};

export default SmoothScroller;
