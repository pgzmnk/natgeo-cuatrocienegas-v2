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
  onFadeIn?: (from: 'top' | 'bottom') => void;
  onFadeOut?: (direction: 'forward' | 'backward', currentIndex: number, done: () => void) => void;
  enabled?: boolean;
  swipeThreshold?: number;
  swipeDirection?: 'vertical' | 'horizontal' | 'both';
}

const WHEEL_THRESHOLD = 60;
const WHEEL_DECAY = 150;
const NAV_COOLDOWN = 350;
const ENTER_COOLDOWN = 300;

export const usePinnedScroll = ({
  containerRef, innerRef, totalItems, onNavigate,
  onFadeIn, onFadeOut,
  enabled = true, swipeThreshold = 50, swipeDirection = 'vertical',
}: Options) => {
  const id = useId();
  const st = useRef<ScrollTrigger | null>(null);
  const idx = useRef(0);
  const count = useRef(totalItems);
  const busy = useRef(false);
  const exiting = useRef(false);
  const exited = useRef(false);
  const exitDir = useRef<'forward' | 'backward' | null>(null);
  const enterAt = useRef(0);
  const wheel = useRef({ acc: 0, time: 0, cooldown: 0, dir: 0 });
  const touch = useRef({ x: 0, y: 0, dx: 0, dy: 0, time: 0, active: false, cooldown: 0 });
  const cbs = useRef({ onNavigate, onFadeIn, onFadeOut });

  useEffect(() => {
    cbs.current = { onNavigate, onFadeIn, onFadeOut };
    count.current = totalItems;
  });

  const setAnimating = useCallback((v: boolean) => { busy.current = v; }, []);

  const emitProgress = useCallback((active: boolean) => {
    if (typeof window === 'undefined') return;
    const trigger = st.current;
    if (!trigger) return;

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return;

    window.dispatchEvent(new CustomEvent('pinnedscroll:progress', {
      detail: {
        id,
        currentIndex: idx.current,
        totalItems: count.current,
        sectionStart: trigger.start / maxScroll,
        sectionEnd: trigger.end / maxScroll,
        isActive: active
      }
    }));
  }, [id]);

  const setCurrentIndex = useCallback((v: number) => {
    idx.current = Math.max(0, Math.min(count.current - 1, v));
    emitProgress(true);
  }, [emitProgress]);

  useEffect(() => {
    if (!enabled || !containerRef.current || !innerRef.current || !totalItems) return;

    const container = containerRef.current;
    const inner = innerRef.current;
    const isMe = () => activeSection === id;
    const inRange = () => st.current?.isActive ?? false;

    const enter = (from: 'top' | 'bottom') => {
      if (isMe()) return;
      activeSection = id;
      busy.current = false;
      exiting.current = false;
      exited.current = false;
      exitDir.current = null;
      enterAt.current = Date.now();
      idx.current = from === 'top' ? 0 : count.current - 1;
      wheel.current = { acc: 0, time: 0, cooldown: Date.now() + 150, dir: 0 };
      touch.current.cooldown = Date.now() + 150;
      container.style.touchAction = inner.style.touchAction = 'none';
      cbs.current.onFadeIn?.(from);
      setTimeout(() => emitProgress(true), 50);
    };

    const leave = () => {
      if (activeSection === id) activeSection = null;
      if (!exiting.current) {
        exited.current = false;
        exitDir.current = null;
      }
      wheel.current.acc = 0;
      container.style.touchAction = inner.style.touchAction = '';
      window.dispatchEvent(new CustomEvent('pinnedscroll:leave', { detail: { id } }));
    };

    const startExit = (dir: 'forward' | 'backward') => {
      if (exiting.current || exited.current) return;
      exiting.current = true;
      exitDir.current = dir;
      exited.current = true;
      cbs.current.onFadeOut?.(dir, idx.current, () => {
        exiting.current = false;
        if (st.current) {
          st.current.scroll(dir === 'forward' ? st.current.end : st.current.start);
        }
      });
    };

    const reenter = () => {
      if (!exited.current) return;
      const from = exitDir.current === 'forward' ? 'bottom' : 'top';
      exited.current = false;
      exiting.current = false;
      exitDir.current = null;
      activeSection = id;
      busy.current = false;
      enterAt.current = Date.now();
      idx.current = from === 'top' ? 0 : count.current - 1;
      wheel.current = { acc: 0, time: 0, cooldown: Date.now() + 150, dir: 0 };
      touch.current.cooldown = Date.now() + 150;
      container.style.touchAction = inner.style.touchAction = 'none';
      cbs.current.onFadeIn?.(from);
    };

    const onWheel = (e: WheelEvent) => {
      if (!inRange()) return;

      const now = Date.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const delta = Math.abs(e.deltaY);

      if (exited.current && !exiting.current) {
        if (dir !== (exitDir.current === 'forward' ? 1 : -1)) {
          reenter();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }

      if (exiting.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (!isMe()) return;

      // Signal navbar visibility based on scroll direction
      window.dispatchEvent(new CustomEvent('pinned:wheel', { detail: { up: dir < 0 } }));

      e.preventDefault();
      e.stopImmediatePropagation();

      if (now < wheel.current.cooldown || busy.current) return;

      const atStart = idx.current <= 0;
      const atEnd = idx.current >= count.current - 1;

      if ((atStart && dir < 0) || (atEnd && dir > 0)) {
        if (now >= enterAt.current + ENTER_COOLDOWN) startExit(dir > 0 ? 'forward' : 'backward');
        return;
      }

      if (now - wheel.current.time > WHEEL_DECAY || dir !== wheel.current.dir) wheel.current.acc = 0;
      wheel.current.time = now;
      wheel.current.dir = dir;
      wheel.current.acc += delta;

      if (wheel.current.acc >= WHEEL_THRESHOLD) {
        wheel.current.acc = 0;
        wheel.current.cooldown = now + NAV_COOLDOWN;
        cbs.current.onNavigate(idx.current + dir, dir as 1 | -1);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!inRange()) return;
      const t = e.touches[0];
      touch.current = { ...touch.current, x: t.clientX, y: t.clientY, dx: 0, dy: 0, time: Date.now(), active: true };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touch.current.active || !inRange()) return;
      const t = e.touches[0];
      touch.current.dx = touch.current.x - t.clientX;
      touch.current.dy = touch.current.y - t.clientY;

      const primary = swipeDirection === 'horizontal' ? touch.current.dx : touch.current.dy;

      if (exited.current && !exiting.current) {
        if ((primary > 0 ? 1 : -1) !== (exitDir.current === 'forward' ? 1 : -1)) {
          reenter();
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }

      if (exiting.current) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (!isMe()) return;

      const secondary = swipeDirection === 'horizontal' ? touch.current.dy : touch.current.dx;
      if (swipeDirection === 'both' || Math.abs(primary) > Math.abs(secondary)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };

    const onTouchEnd = () => {
      if (!touch.current.active) return;
      touch.current.active = false;
      if (!inRange() || !isMe() || exiting.current || exited.current) return;

      const now = Date.now();
      const { dx, dy, time } = touch.current;
      const dur = now - time;
      const primary = swipeDirection === 'horizontal' ? dx : dy;
      const secondary = swipeDirection === 'horizontal' ? dy : dx;
      const delta = swipeDirection === 'both' ? (Math.abs(dy) > Math.abs(dx) ? dy : dx) : primary;
      const dir = delta > 0 ? 1 : -1;

      if (busy.current || now < touch.current.cooldown) return;

      const vel = Math.abs(primary) / Math.max(dur, 1);
      const thresh = vel > 0.5 && dur < 300 ? swipeThreshold * 0.5 : swipeThreshold;
      const valid = swipeDirection === 'both'
        ? Math.abs(primary) > thresh || Math.abs(secondary) > thresh
        : Math.abs(primary) > Math.abs(secondary) && Math.abs(primary) > thresh;

      if (!valid) return;

      const atStart = idx.current <= 0;
      const atEnd = idx.current >= count.current - 1;

      if ((dir < 0 && atStart) || (dir > 0 && atEnd)) {
        if (now >= enterAt.current + ENTER_COOLDOWN) startExit(dir > 0 ? 'forward' : 'backward');
        return;
      }

      touch.current.cooldown = now + NAV_COOLDOWN;
      window.dispatchEvent(new CustomEvent('pinned:wheel', { detail: { up: dir < 0 } }));
      cbs.current.onNavigate(idx.current + dir, dir as 1 | -1);
    };

    st.current = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      pin: inner,
      pinSpacing: false,
      anticipatePin: 1,
      onEnter: () => { if (!exited.current) enter('top'); },
      onLeave: leave,
      onEnterBack: () => { if (!exited.current) enter('bottom'); },
      onLeaveBack: leave,
    });

    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', () => { touch.current.active = false; }, { passive: true, capture: true });

    return () => {
      leave();
      st.current?.kill();
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      window.removeEventListener('touchmove', onTouchMove, { capture: true });
      window.removeEventListener('touchend', onTouchEnd, { capture: true });
    };
  }, [enabled, totalItems, swipeThreshold, swipeDirection, containerRef, innerRef, id, emitProgress]);

  return { currentIndex: idx, isAnimating: busy, setAnimating, setCurrentIndex };
};

export default usePinnedScroll;
