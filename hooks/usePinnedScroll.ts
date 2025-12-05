import { useRef, useCallback, useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface UsePinnedScrollOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  innerRef: React.RefObject<HTMLDivElement | null>;
  totalItems: number;
  onNavigate: (index: number, direction: 1 | -1) => void;
  onEnter?: () => void;
  onLeave?: () => void;
  onEnterBack?: () => void;
  onLeaveBack?: () => void;
  enabled?: boolean;
  wheelThreshold?: number;
  swipeThreshold?: number;
  cooldownMs?: number;
}

interface UsePinnedScrollReturn {
  isPinned: React.MutableRefObject<boolean>;
  currentIndex: React.MutableRefObject<number>;
  isAnimating: React.MutableRefObject<boolean>;
  setAnimating: (value: boolean) => void;
  setCurrentIndex: (value: number) => void;
}

export const usePinnedScroll = ({
  containerRef,
  innerRef,
  totalItems,
  onNavigate,
  onEnter,
  onLeave,
  onEnterBack,
  onLeaveBack,
  enabled = true,
  wheelThreshold = 10,
  swipeThreshold = 30,
  cooldownMs = 100,
}: UsePinnedScrollOptions): UsePinnedScrollReturn => {
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const isPinned = useRef(false);
  const currentIndex = useRef(0);
  const isAnimating = useRef(false);
  const lastWheelTime = useRef(0);
  const touchStart = useRef({ x: 0, y: 0 });

  const setAnimating = useCallback((value: boolean) => {
    isAnimating.current = value;
  }, []);

  const setCurrentIndex = useCallback((value: number) => {
    currentIndex.current = value;
  }, []);

  useEffect(() => {
    if (!enabled || !containerRef.current || !innerRef.current || totalItems === 0) return;

    const container = containerRef.current;
    const inner = innerRef.current;

    // Wheel handler with capture phase
    const handleWheel = (e: WheelEvent) => {
      if (!isPinned.current) return;

      const scrollingDown = e.deltaY > 0;
      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItems - 1;

      if (Math.abs(e.deltaY) < wheelThreshold) return;

      // At boundaries, let Lenis handle it
      if ((atFirst && !scrollingDown) || (atLast && scrollingDown)) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const now = Date.now();
      if (isAnimating.current || now - lastWheelTime.current < cooldownMs) return;

      lastWheelTime.current = now;
      const direction = scrollingDown ? 1 : -1;
      onNavigate(currentIndex.current + direction, direction);
    };

    // Touch handlers with capture phase
    const handleTouchStart = (e: TouchEvent) => {
      touchStart.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPinned.current) return;

      const deltaY = touchStart.current.y - e.touches[0].clientY;
      const swipingDown = deltaY > 0;
      const swipingUp = deltaY < 0;

      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItems - 1;

      // At boundaries, allow native scroll
      if ((atFirst && swipingUp) || (atLast && swipingDown)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isPinned.current || isAnimating.current) return;

      const touchEndY = e.changedTouches[0].clientY;
      const touchEndX = e.changedTouches[0].clientX;
      const deltaY = touchStart.current.y - touchEndY;
      const deltaX = touchStart.current.x - touchEndX;

      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItems - 1;

      // Check if vertical swipe
      if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > swipeThreshold) {
        const direction = deltaY > 0 ? 1 : -1;
        const targetIndex = currentIndex.current + direction;

        // At boundaries, don't navigate
        if (targetIndex < 0 || targetIndex >= totalItems) return;

        onNavigate(targetIndex, direction as 1 | -1);
      }
    };

    // ScrollTrigger setup
    scrollTriggerRef.current = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      pin: inner,
      pinSpacing: false,
      scrub: false,
      anticipatePin: 1,
      fastScrollEnd: true,
      invalidateOnRefresh: true,
      onToggle: (self) => {
        isPinned.current = self.isActive;
        container.style.touchAction = self.isActive ? 'none' : '';
        inner.style.touchAction = self.isActive ? 'none' : '';
      },
      onEnter: () => {
        isPinned.current = true;
        container.style.touchAction = 'none';
        inner.style.touchAction = 'none';
        onEnter?.();
      },
      onLeave: () => {
        isPinned.current = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
        onLeave?.();
      },
      onEnterBack: () => {
        isPinned.current = true;
        container.style.touchAction = 'none';
        inner.style.touchAction = 'none';
        onEnterBack?.();
      },
      onLeaveBack: () => {
        isPinned.current = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
        onLeaveBack?.();
      },
    });

    // Add event listeners with capture phase
    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true, capture: true });

    // Refresh ScrollTrigger
    setTimeout(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }, 100);

    return () => {
      scrollTriggerRef.current?.kill();
      container.style.touchAction = '';
      inner.style.touchAction = '';
      window.removeEventListener('wheel', handleWheel, { capture: true });
      window.removeEventListener('touchstart', handleTouchStart, { capture: true });
      window.removeEventListener('touchmove', handleTouchMove, { capture: true });
      window.removeEventListener('touchend', handleTouchEnd, { capture: true });
    };
  }, [enabled, totalItems, onNavigate, onEnter, onLeave, onEnterBack, onLeaveBack, wheelThreshold, swipeThreshold, cooldownMs, containerRef, innerRef]);

  return {
    isPinned,
    currentIndex,
    isAnimating,
    setAnimating,
    setCurrentIndex,
  };
};

export default usePinnedScroll;
