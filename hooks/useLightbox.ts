import { useCallback, useEffect, useRef, useState } from 'react';
import { useScrollLock } from './useScrollLock';

type Lightbox = {
    open: (idx: number, trigger?: HTMLElement | null) => void;
    close: () => void;
    next: () => void;
    prev: () => void;
    isOpen: boolean;
    activeIdx: number;
};

function pad2(n: number): string {
    return String(n).padStart(2, '0');
}

function setUrlPhoto(plate: number | null) {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (plate === null) {
        url.searchParams.delete('photo');
    } else {
        url.searchParams.set('photo', pad2(plate));
    }
    window.history.replaceState({}, '', url.toString());
}

function readUrlPhoto(): number | null {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('photo');
    if (!raw) return null;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
}

export function useLightbox(total: number, slug: string | null): Lightbox {
    const [isOpen, setIsOpen] = useState(false);
    const [activeIdx, setActiveIdx] = useState(0);
    const triggerRef = useRef<HTMLElement | null>(null);
    const lastInitialisedSlug = useRef<string | null>(null);

    useScrollLock(isOpen);

    const open = useCallback((idx: number, trigger?: HTMLElement | null) => {
        if (total <= 0) return;
        const clamped = Math.max(0, Math.min(total - 1, idx));
        triggerRef.current = trigger ?? (document.activeElement as HTMLElement | null);
        setActiveIdx(clamped);
        setIsOpen(true);
        setUrlPhoto(clamped + 1);
    }, [total]);

    const close = useCallback(() => {
        setIsOpen(false);
        setUrlPhoto(null);
        const t = triggerRef.current;
        if (t && document.contains(t)) {
            requestAnimationFrame(() => t.focus({ preventScroll: true }));
        }
    }, []);

    const next = useCallback(() => {
        if (total <= 0) return;
        setActiveIdx((i) => {
            const ni = (i + 1) % total;
            setUrlPhoto(ni + 1);
            return ni;
        });
    }, [total]);

    const prev = useCallback(() => {
        if (total <= 0) return;
        setActiveIdx((i) => {
            const ni = (i - 1 + total) % total;
            setUrlPhoto(ni + 1);
            return ni;
        });
    }, [total]);

    // On slug change: close any open lightbox, then attempt deep-link from ?photo=NN.
    // Read the URL param BEFORE clearing it so a `?article=B&photo=04` arrival still opens.
    useEffect(() => {
        const prev = lastInitialisedSlug.current;
        const isFirstMount = prev === null;
        const slugChanged = !isFirstMount && prev !== slug;
        const targetPlate = readUrlPhoto();

        if (slugChanged) {
            setIsOpen(false);
            setActiveIdx(0);
            if (targetPlate === null) setUrlPhoto(null);
        }

        if (total <= 0) return;
        lastInitialisedSlug.current = slug;

        if (targetPlate !== null && targetPlate >= 1 && targetPlate <= total) {
            setActiveIdx(targetPlate - 1);
            setIsOpen(true);
        }
    }, [total, slug]);

    // Keyboard handlers while open.
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                close();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                next();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                prev();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, close, next, prev]);

    // Focus trap inside [data-region="lightbox"].
    useEffect(() => {
        if (!isOpen) return;
        const root = document.querySelector<HTMLElement>('[data-region="lightbox"]');
        if (!root) return;

        const trapHandler = (e: KeyboardEvent) => {
            if (e.key !== 'Tab') return;
            const selectors = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input, select, textarea';
            const tabbables = Array.from(root.querySelectorAll<HTMLElement>(selectors))
                .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
            if (tabbables.length === 0) return;
            const first = tabbables[0];
            const last = tabbables[tabbables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };

        // Move focus into the overlay on open.
        const firstButton = root.querySelector<HTMLElement>('button');
        firstButton?.focus({ preventScroll: true });

        document.addEventListener('keydown', trapHandler);
        return () => document.removeEventListener('keydown', trapHandler);
    }, [isOpen]);

    return { open, close, next, prev, isOpen, activeIdx };
}
