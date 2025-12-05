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
  swipeThreshold = 50,
  cooldownMs = 100,
}: UsePinnedScrollOptions): UsePinnedScrollReturn => {
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);
  const isPinned = useRef(false);
  const currentIndex = useRef(0);
  const isAnimating = useRef(false);
  const lastWheelTime = useRef(0);
  const touchStart = useRef({ x: 0, y: 0, time: 0 });
  const touchDelta = useRef({ x: 0, y: 0 });
  const isTouching = useRef(false);
  const totalItemsRef = useRef(totalItems);

  const onNavigateRef = useRef(onNavigate);
  const onEnterRef = useRef(onEnter);
  const onLeaveRef = useRef(onLeave);
  const onEnterBackRef = useRef(onEnterBack);
  const onLeaveBackRef = useRef(onLeaveBack);

  useEffect(() => {
    onNavigateRef.current = onNavigate;
    onEnterRef.current = onEnter;
    onLeaveRef.current = onLeave;
    onEnterBackRef.current = onEnterBack;
    onLeaveBackRef.current = onLeaveBack;
    totalItemsRef.current = totalItems;
  });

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

    const handleWheel = (e: WheelEvent) => {
      if (!isPinned.current) return;

      const scrollingDown = e.deltaY > 0;
      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItemsRef.current - 1;

      if (Math.abs(e.deltaY) < wheelThreshold) return;
      if ((atFirst && !scrollingDown) || (atLast && scrollingDown)) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const now = Date.now();
      if (isAnimating.current || now - lastWheelTime.current < cooldownMs) return;

      lastWheelTime.current = now;
      const direction = scrollingDown ? 1 : -1;
      onNavigateRef.current(currentIndex.current + direction, direction);
    };

    const handleTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      touchStart.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
      touchDelta.current = { x: 0, y: 0 };
      isTouching.current = true;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isPinned.current || !isTouching.current) return;

      const touch = e.touches[0];
      const deltaY = touchStart.current.y - touch.clientY;
      const deltaX = touchStart.current.x - touch.clientX;

      touchDelta.current = { x: deltaX, y: deltaY };

      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItemsRef.current - 1;

      if ((atFirst && deltaY < 0) || (atLast && deltaY > 0)) return;

      if (Math.abs(deltaY) > Math.abs(deltaX)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    const handleTouchEnd = () => {
      if (!isPinned.current || !isTouching.current) return;
      isTouching.current = false;
      if (isAnimating.current) return;

      const deltaY = touchDelta.current.y;
      const deltaX = touchDelta.current.x;
      const touchDuration = Date.now() - touchStart.current.time;

      const velocityY = Math.abs(deltaY) / Math.max(touchDuration, 1);
      const isQuickFlick = velocityY > 0.5 && touchDuration < 300;

      const atFirst = currentIndex.current <= 0;
      const atLast = currentIndex.current >= totalItemsRef.current - 1;

      const effectiveThreshold = isQuickFlick ? swipeThreshold * 0.5 : swipeThreshold;

      if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > effectiveThreshold) {
        const direction = deltaY > 0 ? 1 : -1;
        const targetIndex = currentIndex.current + direction;

        if ((direction === -1 && atFirst) || (direction === 1 && atLast)) return;
        if (targetIndex < 0 || targetIndex >= totalItemsRef.current) return;

        onNavigateRef.current(targetIndex, direction as 1 | -1);
      }
    };

    const handleTouchCancel = () => {
      isTouching.current = false;
      touchDelta.current = { x: 0, y: 0 };
    };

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
        onEnterRef.current?.();
      },
      onLeave: () => {
        isPinned.current = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
        onLeaveRef.current?.();
      },
      onEnterBack: () => {
        isPinned.current = true;
        container.style.touchAction = 'none';
        inner.style.touchAction = 'none';
        onEnterBackRef.current?.();
      },
      onLeaveBack: () => {
        isPinned.current = false;
        container.style.touchAction = '';
        inner.style.touchAction = '';
        onLeaveBackRef.current?.();
      },
    });

    window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true, capture: true });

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
      window.removeEventListener('touchcancel', handleTouchCancel, { capture: true });
    };
  }, [enabled, totalItems, wheelThreshold, swipeThreshold, cooldownMs, containerRef, innerRef]);

  return { isPinned, currentIndex, isAnimating, setAnimating, setCurrentIndex };
};

export default usePinnedScroll;
