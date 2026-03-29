'use client'

import React, { useRef, ElementType, useEffect, useCallback, useMemo, memo } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import useWindowSize from '@/hooks/useWindowSize';

gsap.registerPlugin(SplitText, ScrollTrigger);

interface SplitTextInstance {
    lines: HTMLElement[];
    revert: () => void;
}

interface AnimatedSubsProps<T extends ElementType = 'p'> {
    readonly phrase: string;
    readonly once?: boolean;
    readonly as?: T;
    readonly className?: string;
    readonly delay?: number;
    readonly color?: string;
    readonly direction?: 'left' | 'right' | 'center';
    /** Omit SplitText line masks (overflow: clip) — use in tight drawers to avoid clipped ascenders */
    readonly disableLineMask?: boolean;
    readonly fontSizes?: {
        desktop?: number;
        tablet?: number;
        mobile?: number;
    };
}

type ComponentProps<T extends ElementType> = AnimatedSubsProps<T> & Omit<React.ComponentPropsWithoutRef<T>, keyof AnimatedSubsProps<T>>;

const ANIMATION_CONFIG = {
    SCROLL_START: 'top 85%',
    DURATION: 1,
    STAGGER: 0.1,
    EASE: 'power4.out',
    OUT_DURATION: 0.6,
    OUT_STAGGER: 0.05,
    OUT_EASE: 'power2.in',
    LINE_THRESHOLD: 0.1,
    LINES_CLASS: 'line++'
} as const;

const AnimatedSubs = <T extends ElementType = 'p'>({
    phrase,
    once = true,
    as,
    className = '',
    delay = 0,
    color = "text-foreground/80",
    direction = 'center',
    disableLineMask = false,
    fontSizes,
    ...rest
}: ComponentProps<T>) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const textElementRef = useRef<HTMLElement>(null);
    const splitInstanceRef = useRef<SplitTextInstance | null>(null);
    const linesRef = useRef<readonly HTMLElement[]>([]);
    const hasAnimatedRef = useRef<boolean>(false);
    const cleanupRef = useRef<(() => void) | null>(null);

    const { windowWidth } = useWindowSize();
    const Component = as || 'p';

    const containerClasses = useMemo(() => {
        const baseClasses = 'flex';
        if (direction === 'left') {
            return `${baseClasses} w-fit flex-row justify-start items-start`;
        } else if (direction === 'right') {
            return `${baseClasses} w-full justify-end items-center`;
        } else {
            return `${baseClasses} w-full justify-center items-center`;
        }
    }, [direction]);

    const textAlignmentClasses = useMemo(() => {
        if (direction === 'left') return 'text-left';
        if (direction === 'right') return 'text-right';
        return 'text-center';
    }, [direction]);

    const responsiveFontStyles = useMemo(() => {
        if (!fontSizes) return {};

        const styles: React.CSSProperties = {};

        // Apply font size based on current screen size
        if (windowWidth >= 1024 && fontSizes.desktop) {
            styles.fontSize = `${fontSizes.desktop}px`;
        } else if (windowWidth >= 768 && fontSizes.tablet) {
            styles.fontSize = `${fontSizes.tablet}px`;
        } else if (fontSizes.mobile) {
            styles.fontSize = `${fontSizes.mobile}px`;
        }

        return styles;
    }, [fontSizes, windowWidth]);

    const fontSizeClasses = useMemo(() => {
        // Skip default text-base if fontSizes prop is provided or if className contains a text-size class
        const hasTextSizeClass = className && /text-(xs|sm|base|lg|xl|[2-9]xl)/.test(className);
        return (fontSizes || hasTextSizeClass) ? '' : 'text-base';
    }, [fontSizes, className]);

    const textClasses = useMemo(() => {
        // Check if className already contains a font family class
        const hasFontClass = className && (className.includes('font-bamba-bold') || className.includes('font-averia-serif-libre') || className.includes('font-'));
        const defaultFont = hasFontClass ? '' : 'font-body';
        const hasLeading = className && /\bleading-[^\s]+/.test(className);
        const leadingDefault = hasLeading ? '' : 'leading-tight';
        return `${fontSizeClasses} ${textAlignmentClasses} ${defaultFont} ${leadingDefault} ${className}`.trim();
    }, [fontSizeClasses, textAlignmentClasses, className]);

    const animationProps = useMemo(() => ({
        y: "0%",
        duration: ANIMATION_CONFIG.DURATION,
        stagger: ANIMATION_CONFIG.STAGGER,
        ease: ANIMATION_CONFIG.EASE,
        delay
    }), [delay]);

    const outAnimationProps = useMemo(() => ({
        y: "100%",
        duration: ANIMATION_CONFIG.OUT_DURATION,
        stagger: ANIMATION_CONFIG.OUT_STAGGER,
        ease: ANIMATION_CONFIG.OUT_EASE
    }), []);

    const initializeSplitText = useCallback((): SplitTextInstance | null => {
        const textElement = textElementRef.current;
        if (!textElement || !phrase?.trim()) return null;
        if (splitInstanceRef.current) {
            splitInstanceRef.current.revert();
            splitInstanceRef.current = null;
        }
        try {
            const splitInstance = SplitText.create(textElement, {
                type: "lines",
                ...(disableLineMask ? {} : { mask: "lines" as const }),
                linesClass: ANIMATION_CONFIG.LINES_CLASS,
                lineThreshold: ANIMATION_CONFIG.LINE_THRESHOLD,
            }) as unknown as SplitTextInstance;
            splitInstanceRef.current = splitInstance;
            linesRef.current = Object.freeze([...splitInstance.lines]);
            const computedStyle = window.getComputedStyle(textElement);
            const textIndent = computedStyle.textIndent;
            if (textIndent && textIndent !== "0px" && splitInstance.lines.length > 0) {
                splitInstance.lines[0].style.paddingLeft = textIndent;
                textElement.style.textIndent = "0";
            }
            gsap.set(linesRef.current, { y: "100%" });
            return splitInstance;
        } catch (error) {
            console.error('SplitText initialization failed:', error);
            return null;
        }
    }, [phrase, disableLineMask]);

    const cleanup = useCallback(() => {
        if (splitInstanceRef.current) {
            splitInstanceRef.current.revert();
            splitInstanceRef.current = null;
        }
        ScrollTrigger.getAll().forEach(trigger => {
            if (trigger.trigger === containerRef.current) {
                trigger.kill();
            }
        });
        linesRef.current = [];
        hasAnimatedRef.current = false;
    }, []);

    useGSAP(() => {
        const container = containerRef.current;
        if (!container || !phrase?.trim()) return;
        const splitInstance = initializeSplitText();
        if (!splitInstance) return;
        const scrollTrigger = ScrollTrigger.create({
            trigger: container,
            start: ANIMATION_CONFIG.SCROLL_START,
            end: 'bottom 15%',
            onEnter: () => {
                if (linesRef.current.length > 0) {
                    if (once && hasAnimatedRef.current) {
                        // If once=true and already animated, do nothing
                        return;
                    }
                    gsap.set(linesRef.current, { y: "100%" });
                    gsap.to(linesRef.current, animationProps);
                    if (once) {
                        hasAnimatedRef.current = true;
                    }
                }
            },
            onLeave: () => {
                if (!once && linesRef.current.length > 0) {
                    gsap.to(linesRef.current, outAnimationProps);
                    hasAnimatedRef.current = false;
                }
            },
            onEnterBack: () => {
                if (!once && linesRef.current.length > 0) {
                    gsap.set(linesRef.current, { y: "100%" });
                    gsap.to(linesRef.current, animationProps);
                }
            },
            onLeaveBack: () => {
                if (!once && linesRef.current.length > 0) {
                    gsap.to(linesRef.current, outAnimationProps);
                    hasAnimatedRef.current = false;
                }
            }
        });
        cleanupRef.current = () => {
            scrollTrigger.kill();
            if (splitInstanceRef.current) {
                splitInstanceRef.current.revert();
                splitInstanceRef.current = null;
            }
        };
        return cleanupRef.current;
    }, { scope: containerRef, dependencies: [phrase, delay, once, disableLineMask], revertOnUpdate: true });

    useEffect(() => {
        hasAnimatedRef.current = false;
    }, [phrase]);

    useEffect(() => {
        return () => {
            cleanup();
        };
    }, [cleanup]);

    if (!phrase?.trim()) {
        return null;
    }

    return (
        <div ref={containerRef} className={containerClasses}>
            {React.createElement(
                Component,
                {
                    ref: textElementRef,
                    className: textClasses,
                    style: {
                        ...responsiveFontStyles,
                        color: color.startsWith('text-[') && color.endsWith(']')
                            ? color.slice(6, -1)
                            : undefined,
                        ...rest.style
                    },
                    ...rest
                },
                phrase
            )}
        </div>
    );
};

const MemoizedAnimatedSubs = memo(AnimatedSubs, (prevProps, nextProps) => {
    const keysToCompare: (keyof AnimatedSubsProps)[] = ['phrase', 'once', 'as', 'className', 'delay', 'color', 'direction', 'disableLineMask', 'fontSizes'];
    return keysToCompare.every(key => {
        if (key === 'fontSizes') {
            return JSON.stringify(prevProps[key]) === JSON.stringify(nextProps[key]);
        }
        return prevProps[key] === nextProps[key];
    });
}) as typeof AnimatedSubs;

export default MemoizedAnimatedSubs;