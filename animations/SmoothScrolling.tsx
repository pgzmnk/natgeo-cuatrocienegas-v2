'use client';

import { useLayoutEffect, useRef, useCallback, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import useWindowSize from '@/hooks/useWindowSize';

interface WindowWithLenis extends Window {
    lenis?: Lenis;
    sequenceLoading?: boolean;
}

const SmoothScroller = () => {
    const lenisRef = useRef<Lenis | null>(null);
    const rafRef = useRef<number | null>(null);
    const { isTablet } = useWindowSize();
    const pathname = usePathname();

    const raf = useCallback((time: number) => {
        if (lenisRef.current) {
            lenisRef.current.raf(time);
        }
        rafRef.current = requestAnimationFrame(raf);
    }, []);

    const initializeLenis = useCallback(() => {
        if (lenisRef.current) return;

        lenisRef.current = new Lenis({
            duration: isTablet ? 2.5 : 2.5,
            easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            wheelMultiplier: isTablet ? 0.8 : 1,
            touchMultiplier: isTablet ? 1 : 1.2,
            infinite: false,
            smoothWheel: true,
            lerp: isTablet ? 0.12 : 0.1
        });

        if (typeof window !== 'undefined') {
            (window as WindowWithLenis).lenis = lenisRef.current;
        }

        rafRef.current = requestAnimationFrame(raf);
    }, [isTablet, raf]);

    const destroyLenis = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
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
        // Reset sequence loading on mount to prevent stuck scroll lock
        if (typeof window !== 'undefined') {
            (window as WindowWithLenis).sequenceLoading = false;
        }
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
        // Reset sequence loading on page change
        if (typeof window !== 'undefined') {
            (window as WindowWithLenis).sequenceLoading = false;
        }
        
        // Force Lenis to recalculate scroll limits after content loads
        const timeouts: NodeJS.Timeout[] = [];
        timeouts.push(setTimeout(() => {
            lenisRef.current?.resize();
        }, 100));
        timeouts.push(setTimeout(() => {
            lenisRef.current?.resize();
        }, 500));
        timeouts.push(setTimeout(() => {
            lenisRef.current?.resize();
        }, 1000));
        
        return () => {
            timeouts.forEach(timeout => clearTimeout(timeout));
        };
    }, [pathname]);

    useEffect(() => {
        const preventScroll = (e: Event) => {
            if ((window as WindowWithLenis).sequenceLoading) {
                e.preventDefault();
                e.stopPropagation();
                return false;
            }
        };

        const preventKeyScroll = (e: KeyboardEvent) => {
            if ((window as WindowWithLenis).sequenceLoading) {
                const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
                if (keys.includes(e.key)) {
                    e.preventDefault();
                    e.stopPropagation();
                    return false;
                }
            }
        };

        const checkScrollLock = () => {
            if (typeof window === 'undefined') return;

            const isLoading = (window as WindowWithLenis).sequenceLoading;

            if (isLoading) {
                document.body.style.overflow = 'hidden';
                document.body.style.position = 'fixed';
                document.body.style.width = '100%';
                document.body.style.height = '100vh';
                document.documentElement.style.overflow = 'hidden';
                if (lenisRef.current) {
                    lenisRef.current.stop();
                }
            } else {
                document.body.style.overflow = '';
                document.body.style.position = '';
                document.body.style.width = '';
                document.body.style.height = '';
                document.documentElement.style.overflow = '';
                if (lenisRef.current) {
                    lenisRef.current.start();
                }
            }
        };

        window.addEventListener('wheel', preventScroll, { passive: false });
        window.addEventListener('touchmove', preventScroll, { passive: false });
        window.addEventListener('keydown', preventKeyScroll, { passive: false });

        const interval = setInterval(checkScrollLock, 16);
        checkScrollLock();
        
        // Monitor document body height changes to update Lenis scroll limits
        const resizeObserver = new ResizeObserver(() => {
            lenisRef.current?.resize();
        });
        
        if (document.body) {
            resizeObserver.observe(document.body);
        }

        return () => {
            clearInterval(interval);
            window.removeEventListener('wheel', preventScroll);
            window.removeEventListener('touchmove', preventScroll);
            window.removeEventListener('keydown', preventKeyScroll);
            resizeObserver.disconnect();
            document.body.style.overflow = '';
            document.body.style.position = '';
            document.body.style.width = '';
            document.body.style.height = '';
            document.documentElement.style.overflow = '';
            if (lenisRef.current) {
                lenisRef.current.start();
            }
        };
    }, []);

    return null;
};

export default SmoothScroller;