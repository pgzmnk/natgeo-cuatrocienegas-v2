import { useRef, useCallback, useEffect, useId } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

// Global: which section currently owns scroll events
let activeSection: string | null = null;

interface Options {
  containerRef: React.RefObject<HTMLDivElement | null>;
  innerRef: React.RefObject<HTMLDivElement | null>;
  totalItems: number;
  onNavigate: (index: number, direction: 1 | -1) => void;
  onEnter?: () => void;
  onLeave?: () => void;
  onEnterBack?: () => void;
  onLeaveBack?: () => void;
  enabled?: boolean;
  swipeThreshold?: number;
  swipeDirection?: 'vertical' | 'horizontal' | 'both';
}

const WHEEL_THRESHOLD = 80;
const WHEEL_DECAY = 120;
const NAV_COOLDOWN = 400;

export const usePinnedScroll = ({
  containerRef, innerRef, totalItems, onNavigate,
  onEnter, onLeave, onEnterBack, onLeaveBack,
  enabled = true, swipeThreshold = 50, swipeDirection = 'vertical',
}: Options) => {
  const id = useId();
  const scrollTrigger = useRef<ScrollTrigger | null>(null);
  const index = useRef(0);
  const items = useRef(totalItems);
  const animating = useRef(false);

  // Track if we're in the "ready to exit" state (at boundary, waiting to release)
  const readyToExit = useRef(false);

  const wheel = useRef({ acc: 0, time: 0, cooldown: 0, dir: 0 });
  const touch = useRef({ x: 0, y: 0, dx: 0, dy: 0, time: 0, active: false, cooldown: 0 });

  const callbacks = useRef({ onNavigate, onEnter, onLeave, onEnterBack, onLeaveBack });

  useEffect(() => {
    Object.assign(callbacks.current, { onNavigate, onEnter, onLeave, onEnterBack, onLeaveBack });
    items.current = totalItems;
  });

  const setAnimating = useCallback((v: boolean) => {
    animating.current = v;
  }, []);

  const setCurrentIndex = useCallback((v: number) => {
    index.current = Math.max(0, Math.min(items.current - 1, v));
  }, []);

  useEffect(() => {
    if (!enabled || !containerRef.current || !innerRef.current || !totalItems) return;

    const container = containerRef.current;
    const inner = innerRef.current;

    const isActive = () => activeSection === id;
    const isInTriggerRange = () => scrollTrigger.current?.isActive ?? false;

    const claim = () => {
      activeSection = id;
      readyToExit.current = false;
      wheel.current = { acc: 0, time: 0, cooldown: Date.now() + 200, dir: 0 };
      touch.current.cooldown = Date.now() + 200;
      container.style.touchAction = inner.style.touchAction = 'none';
    };

    const release = () => {
      if (activeSection === id) activeSection = null;
      readyToExit.current = false;
      wheel.current.acc = 0;
      container.style.touchAction = inner.style.touchAction = '';
    };

    const onWheel = (e: WheelEvent) => {
      // Only handle if ScrollTrigger says we're in range
      if (!isInTriggerRange()) return;

      const now = Date.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const delta = Math.abs(e.deltaY);

      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      // If at boundary and continuing in same direction, mark ready to exit
      // Don't capture - let ScrollTrigger handle the leave
      if ((atStart && dir < 0) || (atEnd && dir > 0)) {
        if (readyToExit.current) {
          // Already ready, let it go
          wheel.current.acc = 0;
          return;
        }
        // First time hitting boundary - mark ready but still capture this event
        readyToExit.current = true;
        wheel.current.acc = 0;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      // Moving away from boundary - clear ready state
      readyToExit.current = false;

      // Capture scroll
      e.preventDefault();
      e.stopImmediatePropagation();

      // Must be active section
      if (!isActive()) return;

      // During cooldown or animation, just capture but don't navigate
      if (now < wheel.current.cooldown || animating.current) return;

      // Reset accumulator if direction changed or too much time passed
      if (now - wheel.current.time > WHEEL_DECAY || dir !== wheel.current.dir) {
        wheel.current.acc = 0;
      }

      wheel.current.time = now;
      wheel.current.dir = dir;
      wheel.current.acc += delta;

      if (wheel.current.acc >= WHEEL_THRESHOLD) {
        wheel.current.acc = 0;
        wheel.current.cooldown = now + NAV_COOLDOWN;
        callbacks.current.onNavigate(index.current + dir, dir as 1 | -1);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!isInTriggerRange()) return;
      const t = e.touches[0];
      touch.current = { ...touch.current, x: t.clientX, y: t.clientY, dx: 0, dy: 0, time: Date.now(), active: true };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touch.current.active || !isInTriggerRange()) return;

      const t = e.touches[0];
      touch.current.dx = touch.current.x - t.clientX;
      touch.current.dy = touch.current.y - t.clientY;

      const primary = swipeDirection === 'horizontal' ? touch.current.dx : touch.current.dy;
      const secondary = swipeDirection === 'horizontal' ? touch.current.dy : touch.current.dx;
      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      // At boundaries heading out, check ready state
      if ((atStart && primary < 0) || (atEnd && primary > 0)) {
        if (readyToExit.current) return; // Let native scroll happen
        readyToExit.current = true;
        // Still capture this move
      } else {
        readyToExit.current = false;
      }

      if (swipeDirection === 'both' || Math.abs(primary) > Math.abs(secondary)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    const onTouchEnd = () => {
      if (!touch.current.active) return;
      touch.current.active = false;

      if (!isInTriggerRange() || !isActive()) return;

      const now = Date.now();
      const { dx, dy, time } = touch.current;
      const duration = now - time;
      const primary = swipeDirection === 'horizontal' ? dx : dy;
      const secondary = swipeDirection === 'horizontal' ? dy : dx;
      const delta = swipeDirection === 'both' ? (Math.abs(dy) > Math.abs(dx) ? dy : dx) : primary;
      const dir = delta > 0 ? 1 : -1;

      // During cooldown or animation, ignore
      if (animating.current || now < touch.current.cooldown) return;

      const velocity = Math.abs(primary) / Math.max(duration, 1);
      const threshold = velocity > 0.5 && duration < 300 ? swipeThreshold * 0.5 : swipeThreshold;

      const valid = swipeDirection === 'both'
        ? Math.abs(primary) > threshold || Math.abs(secondary) > threshold
        : Math.abs(primary) > Math.abs(secondary) && Math.abs(primary) > threshold;

      if (!valid) return;

      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      if ((dir < 0 && atStart) || (dir > 0 && atEnd)) return;

      // Clear ready state since we're navigating
      readyToExit.current = false;
      touch.current.cooldown = now + NAV_COOLDOWN;
      callbacks.current.onNavigate(index.current + dir, dir as 1 | -1);
    };

    const onTouchCancel = () => {
      touch.current.active = false;
    };

    scrollTrigger.current = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      pin: inner,
      pinSpacing: false,
      anticipatePin: 1,
      onEnter: () => { claim(); callbacks.current.onEnter?.(); },
      onLeave: () => { release(); callbacks.current.onLeave?.(); },
      onEnterBack: () => { claim(); callbacks.current.onEnterBack?.(); },
      onLeaveBack: () => { release(); callbacks.current.onLeaveBack?.(); },
    });

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true, capture: true });

    ScrollTrigger.refresh();

    return () => {
      release();
      scrollTrigger.current?.kill();
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchCancel, { capture: true });
    };
  }, [enabled, totalItems, swipeThreshold, swipeDirection, containerRef, innerRef, id]);

  return {
    currentIndex: index,
    isAnimating: animating,
    setAnimating,
    setCurrentIndex,
  };
};

export default usePinnedScroll;
