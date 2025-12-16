import { useRef, useCallback, useEffect, useId } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

let activeSection: string | null = null;

interface Options {
  containerRef: React.RefObject<HTMLDivElement | null>;
  innerRef: React.RefObject<HTMLDivElement | null>;
  totalItems: number;
  onNavigate: (index: number, direction: 1 | -1) => void;
  onFadeIn?: () => void;
  onFadeOut?: (direction: 'forward' | 'backward', done: () => void) => void;
  enabled?: boolean;
  swipeThreshold?: number;
  swipeDirection?: 'vertical' | 'horizontal' | 'both';
}

const WHEEL_THRESHOLD = 60;
const WHEEL_DECAY = 150;
const NAV_COOLDOWN = 350;
const ENTER_COOLDOWN = 800; // Minimum time to view content before exit allowed

export const usePinnedScroll = ({
  containerRef, innerRef, totalItems, onNavigate,
  onFadeIn, onFadeOut,
  enabled = true, swipeThreshold = 50, swipeDirection = 'vertical',
}: Options) => {
  const id = useId();
  const scrollTrigger = useRef<ScrollTrigger | null>(null);
  const index = useRef(0);
  const items = useRef(totalItems);
  const animating = useRef(false);
  const exitAnimating = useRef(false);
  const exitDirection = useRef<'forward' | 'backward' | null>(null);
  const hasExited = useRef(false);
  const enterTime = useRef(0);

  const wheel = useRef({ acc: 0, time: 0, cooldown: 0, dir: 0 });
  const touch = useRef({ x: 0, y: 0, dx: 0, dy: 0, time: 0, active: false, cooldown: 0 });

  const callbacks = useRef({ onNavigate, onFadeIn, onFadeOut });

  useEffect(() => {
    Object.assign(callbacks.current, { onNavigate, onFadeIn, onFadeOut });
    items.current = totalItems;
  });

  const setAnimating = useCallback((v: boolean) => { animating.current = v; }, []);
  const setCurrentIndex = useCallback((v: number) => { index.current = Math.max(0, Math.min(items.current - 1, v)); }, []);

  useEffect(() => {
    if (!enabled || !containerRef.current || !innerRef.current || !totalItems) return;

    const container = containerRef.current;
    const inner = innerRef.current;

    const isActive = () => activeSection === id;
    const isInTriggerRange = () => scrollTrigger.current?.isActive ?? false;

    const claim = () => {
      activeSection = id;
      exitAnimating.current = false;
      exitDirection.current = null;
      enterTime.current = Date.now();
      wheel.current = { acc: 0, time: 0, cooldown: Date.now() + 150, dir: 0 };
      touch.current.cooldown = Date.now() + 150;
      container.style.touchAction = inner.style.touchAction = 'none';
    };

    const release = () => {
      if (activeSection === id) activeSection = null;
      exitAnimating.current = false;
      exitDirection.current = null;
      wheel.current.acc = 0;
      container.style.touchAction = inner.style.touchAction = '';
    };

    const startExitAnimation = (dir: 'forward' | 'backward') => {
      if (exitAnimating.current || hasExited.current) return;
      exitAnimating.current = true;
      exitDirection.current = dir;
      hasExited.current = true;
      callbacks.current.onFadeOut?.(dir, () => {
        exitAnimating.current = false;
      });
    };

    const cancelExit = () => {
      if (!hasExited.current) return;
      hasExited.current = false;
      exitAnimating.current = false;
      exitDirection.current = null;
      claim();
      callbacks.current.onFadeIn?.();
    };

    const onWheel = (e: WheelEvent) => {
      if (!isInTriggerRange()) return;

      const now = Date.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const delta = Math.abs(e.deltaY);
      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      // If we've exited (fade out complete), check if user wants to re-enter
      if (hasExited.current && !exitAnimating.current) {
        const expectedDir = exitDirection.current === 'forward' ? 1 : -1;
        if (dir !== expectedDir) {
          cancelExit();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }

      // During exit animation, block all scrolls
      if (exitAnimating.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      // Not active section - don't capture
      if (!isActive()) return;

      // At boundary trying to exit - start fade out (but only after enter cooldown)
      if ((atStart && dir < 0) || (atEnd && dir > 0)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (now >= enterTime.current + ENTER_COOLDOWN) {
          startExitAnimation(dir > 0 ? 'forward' : 'backward');
        }
        return;
      }

      // Normal scroll capture for navigation
      e.preventDefault();
      e.stopImmediatePropagation();

      if (now < wheel.current.cooldown || animating.current) return;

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

      // If we've exited, check if user wants to re-enter
      if (hasExited.current && !exitAnimating.current) {
        const expectedDir = exitDirection.current === 'forward' ? 1 : -1;
        const dir = primary > 0 ? 1 : -1;
        if (dir !== expectedDir) {
          cancelExit();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }

      if (exitAnimating.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (!isActive()) return;

      if (swipeDirection === 'both' || Math.abs(primary) > Math.abs(secondary)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    const onTouchEnd = () => {
      if (!touch.current.active) return;
      touch.current.active = false;

      if (!isInTriggerRange() || !isActive()) return;
      if (exitAnimating.current || hasExited.current) return;

      const now = Date.now();
      const { dx, dy, time } = touch.current;
      const duration = now - time;
      const primary = swipeDirection === 'horizontal' ? dx : dy;
      const secondary = swipeDirection === 'horizontal' ? dy : dx;
      const delta = swipeDirection === 'both' ? (Math.abs(dy) > Math.abs(dx) ? dy : dx) : primary;
      const dir = delta > 0 ? 1 : -1;

      if (animating.current || now < touch.current.cooldown) return;

      const velocity = Math.abs(primary) / Math.max(duration, 1);
      const threshold = velocity > 0.5 && duration < 300 ? swipeThreshold * 0.5 : swipeThreshold;

      const valid = swipeDirection === 'both'
        ? Math.abs(primary) > threshold || Math.abs(secondary) > threshold
        : Math.abs(primary) > Math.abs(secondary) && Math.abs(primary) > threshold;

      if (!valid) return;

      const atStart = index.current <= 0;
      const atEnd = index.current >= items.current - 1;

      // At boundary trying to exit (but only after enter cooldown)
      if ((dir < 0 && atStart) || (dir > 0 && atEnd)) {
        if (now >= enterTime.current + ENTER_COOLDOWN) {
          startExitAnimation(dir > 0 ? 'forward' : 'backward');
        }
        return;
      }

      touch.current.cooldown = now + NAV_COOLDOWN;
      callbacks.current.onNavigate(index.current + dir, dir as 1 | -1);
    };

    const onTouchCancel = () => { touch.current.active = false; };

    const handleEnter = () => {
      if (hasExited.current) return;
      claim();
      callbacks.current.onFadeIn?.();
    };

    const handleLeave = () => {
      hasExited.current = false;
      release();
    };

    scrollTrigger.current = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      pin: inner,
      pinSpacing: false,
      anticipatePin: 1,
      onEnter: handleEnter,
      onLeave: handleLeave,
      onEnterBack: handleEnter,
      onLeaveBack: handleLeave,
    });

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true, capture: true });

    ScrollTrigger.refresh();

    return () => {
      release();
      hasExited.current = false;
      scrollTrigger.current?.kill();
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
      window.removeEventListener('touchcancel', onTouchCancel, { capture: true });
    };
  }, [enabled, totalItems, swipeThreshold, swipeDirection, containerRef, innerRef, id]);

  return { currentIndex: index, isAnimating: animating, setAnimating, setCurrentIndex };
};

export default usePinnedScroll;
