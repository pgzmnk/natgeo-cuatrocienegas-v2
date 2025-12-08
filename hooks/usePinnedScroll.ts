import { useRef, useCallback, useEffect, useId } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

const activeSection: { id: string | null } = { id: null };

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

const WHEEL_THRESHOLD = 120;
const WHEEL_DECAY = 100;
const NAV_LOCKOUT = 600;
const BOUNDARY_COOLDOWN = 1200;

export const usePinnedScroll = ({
  containerRef, innerRef, totalItems, onNavigate,
  onEnter, onLeave, onEnterBack, onLeaveBack,
  enabled = true, swipeThreshold = 50, swipeDirection = 'vertical',
}: Options) => {
  const id = useId();
  const trigger = useRef<ScrollTrigger | null>(null);
  const pinned = useRef(false);
  const index = useRef(0);
  const animating = useRef(false);
  const items = useRef(totalItems);

  const wheel = useRef({ acc: 0, time: 0, lock: 0, dir: 0, boundary: 0 });
  const touch = useRef({ x: 0, y: 0, dx: 0, dy: 0, time: 0, active: false });

  const callbacks = useRef({ onNavigate, onEnter, onLeave, onEnterBack, onLeaveBack });
  useEffect(() => {
    Object.assign(callbacks.current, { onNavigate, onEnter, onLeave, onEnterBack, onLeaveBack });
    items.current = totalItems;
  });

  const setAnimating = useCallback((v: boolean) => {
    animating.current = v;
    if (v) wheel.current.lock = Date.now() + 1000;
  }, []);

  const setCurrentIndex = useCallback((v: number) => { index.current = v; }, []);

  useEffect(() => {
    if (!enabled || !containerRef.current || !innerRef.current || !totalItems) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const isActive = () => activeSection.id === id;

    const claim = () => {
      activeSection.id = id;
      pinned.current = true;
      wheel.current = { acc: 0, time: 0, lock: Date.now() + 300, dir: 0, boundary: 0 };
      container.style.touchAction = inner.style.touchAction = 'none';
    };

    const release = () => {
      if (activeSection.id === id) activeSection.id = null;
      pinned.current = false;
      wheel.current.acc = 0;
      container.style.touchAction = inner.style.touchAction = '';
    };

    const onWheel = (e: WheelEvent) => {
      if (!pinned.current || !isActive()) return;

      const now = Date.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const delta = Math.abs(e.deltaY);
      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      if (now < wheel.current.boundary) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if ((atStart && dir < 0) || (atEnd && dir > 0)) {
        wheel.current.acc = 0;
        return;
      }

      e.preventDefault();
      e.stopImmediatePropagation();

      if (now < wheel.current.lock || animating.current) return;

      if (now - wheel.current.time > WHEEL_DECAY || dir !== wheel.current.dir) {
        wheel.current.acc = 0;
      }

      wheel.current.time = now;
      wheel.current.dir = dir;
      if (delta >= 2) wheel.current.acc += delta;

      if (wheel.current.acc >= WHEEL_THRESHOLD) {
        wheel.current.acc = 0;
        wheel.current.lock = now + NAV_LOCKOUT;

        const target = index.current + dir;
        if (target <= 0 || target >= items.current - 1) {
          wheel.current.boundary = now + NAV_LOCKOUT + BOUNDARY_COOLDOWN;
        }
        callbacks.current.onNavigate(target, dir as 1 | -1);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!isActive()) return;
      const t = e.touches[0];
      touch.current = { x: t.clientX, y: t.clientY, dx: 0, dy: 0, time: Date.now(), active: true };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinned.current || !touch.current.active || !isActive()) return;

      const t = e.touches[0];
      const dx = touch.current.x - t.clientX;
      const dy = touch.current.y - t.clientY;
      touch.current.dx = dx;
      touch.current.dy = dy;

      const primary = swipeDirection === 'horizontal' ? dx : dy;
      const secondary = swipeDirection === 'horizontal' ? dy : dx;
      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      if ((atStart && primary < 0) || (atEnd && primary > 0)) return;

      if (swipeDirection === 'both' || Math.abs(primary) > Math.abs(secondary)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    const onTouchEnd = () => {
      if (!pinned.current || !touch.current.active || !isActive()) return;
      touch.current.active = false;
      if (animating.current) return;

      const now = Date.now();
      if (now < wheel.current.boundary) return;

      const { dx, dy, time } = touch.current;
      const duration = now - time;
      const primary = swipeDirection === 'horizontal' ? dx : dy;
      const secondary = swipeDirection === 'horizontal' ? dy : dx;

      const velocity = Math.abs(primary) / Math.max(duration, 1);
      const threshold = velocity > 0.5 && duration < 300 ? swipeThreshold * 0.5 : swipeThreshold;

      const valid = swipeDirection === 'both'
        ? Math.abs(primary) > threshold || Math.abs(secondary) > threshold
        : Math.abs(primary) > Math.abs(secondary) && Math.abs(primary) > threshold;

      if (!valid) return;

      const delta = swipeDirection === 'both' ? (Math.abs(dy) > Math.abs(dx) ? dy : dx) : primary;
      const dir = delta > 0 ? 1 : -1;
      const target = index.current + dir;
      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      if ((dir < 0 && atStart) || (dir > 0 && atEnd)) return;
      if (target < 0 || target >= items.current) return;

      if (target <= 0 || target >= items.current - 1) {
        wheel.current.boundary = now + BOUNDARY_COOLDOWN;
      }
      callbacks.current.onNavigate(target, dir as 1 | -1);
    };

    const onTouchCancel = () => {
      touch.current.active = false;
      touch.current.dx = touch.current.dy = 0;
    };

    trigger.current = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      pin: inner,
      pinSpacing: false,
      scrub: false,
      anticipatePin: 1,
      fastScrollEnd: true,
      invalidateOnRefresh: true,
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
      trigger.current?.kill();
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchCancel, { capture: true });
    };
  }, [enabled, totalItems, swipeThreshold, swipeDirection, containerRef, innerRef, id]);

  return {
    isPinned: pinned,
    currentIndex: index,
    isAnimating: animating,
    setAnimating,
    setCurrentIndex,
  };
};

export default usePinnedScroll;
