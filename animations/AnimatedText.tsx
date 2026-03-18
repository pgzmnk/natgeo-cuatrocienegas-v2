"use client";

import { FC, ReactNode, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import MemoizedAnimatedSubs from "./AnimatedSubs";

gsap.registerPlugin(ScrollTrigger, SplitText);

interface AnimatedTextProps {
  children: ReactNode;
  direction: 'left' | 'right';
  textColor?: string;
  textAlign?: string;
  className?: string;
  as?: 'p' | 'span' | 'li';
  stagger?: number;
  duration?: number;
  startTrigger?: string;
}

const extractTextFromChildren = (children: ReactNode): string => {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);

  if (Array.isArray(children)) {
    const parts = children
      .map(child => extractTextFromChildren(child))
      .filter(part => part.length > 0);

    if (parts.length === 0) return '';
    if (parts.length === 1) return parts[0];

    let result = '';
    for (let i = 0; i < parts.length; i++) {
      const current = parts[i];
      if (!current) continue;

      const prev = result;
      const prevEndsWithSpace = prev.length > 0 && /\s$/.test(prev);
      const currentStartsWithSpace = /^\s/.test(current);

      if (prev && !prevEndsWithSpace && !currentStartsWithSpace) {
        result += ' ';
      }

      result += current;
    }

    return result;
  }

  if (children && typeof children === 'object' && 'props' in children) {
    const element = children as React.ReactElement<{ children?: ReactNode }>;
    return extractTextFromChildren(element.props?.children);
  }

  return '';
};

const AnimatedText: FC<AnimatedTextProps> = ({
  children,
  direction,
  textColor = '#1e1e1e',
  textAlign = '',
  className = '',
  as = 'p',
  stagger = 0.1,
  duration = 1,
  startTrigger = 'top 85%'
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement | HTMLSpanElement | HTMLLIElement>(null);
  const text = extractTextFromChildren(children);
  const hasInlineElements = Array.isArray(children) && children.some(child =>
    child && typeof child === 'object' && 'type' in child &&
    (child.type === 'strong' || child.type === 'em' || child.type === 'a' || child.type === 'span')
  );

  useGSAP(() => {
    if (!hasInlineElements || !containerRef.current || !textRef.current) return;

    if (as === 'p') {
      const split = new SplitText(textRef.current, {
        type: "lines",
        mask: "lines",
        linesClass: "split-line"
      });

      gsap.set(split.lines, { y: "100%" });

      const scrollTrigger = ScrollTrigger.create({
        trigger: containerRef.current,
        start: startTrigger,
        end: 'bottom 15%',
        once: true,
        onEnter: () => {
          gsap.to(split.lines, {
            y: "0%",
            duration: duration,
            stagger: stagger,
            ease: 'power4.out'
          });
        }
      });

      return () => {
        scrollTrigger.kill();
        split.revert();
      };
    } else {
      gsap.set(textRef.current, {
        opacity: 0,
        y: 30
      });

      const scrollTrigger = ScrollTrigger.create({
        trigger: containerRef.current,
        start: startTrigger,
        end: 'bottom 15%',
        once: true,
        onEnter: () => {
          gsap.to(textRef.current, {
            opacity: 1,
            y: 0,
            duration: duration,
            ease: 'power4.out'
          });
        }
      });

      return () => {
        scrollTrigger.kill();
      };
    }
  }, { scope: containerRef, dependencies: [hasInlineElements, as] });

  if (!hasInlineElements) {
    if (as === 'li') {
      return (
        <li className={`${className} ${textAlign}`} style={{ color: textColor }}>
          <MemoizedAnimatedSubs phrase={text} as="span" direction={direction} once={true} />
        </li>
      );
    }
    return (
      <MemoizedAnimatedSubs phrase={text} as={as} className={`${className} ${textAlign}`} style={{ color: textColor }} direction={direction} once={true} />
    );
  }

  if (as === 'p') {
    return (
      <div ref={containerRef} className="w-full">
        <p ref={textRef as React.RefObject<HTMLParagraphElement>} className={`${className} ${textAlign}`} style={{ color: textColor }}>
          {children}
        </p>
      </div>
    );
  }

  if (as === 'span') {
    return (
      <div ref={containerRef} className="w-full">
        <span ref={textRef as React.RefObject<HTMLSpanElement>} className={`${className} ${textAlign}`} style={{ color: textColor }}>
          {children}
        </span>
      </div>
    );
  }

  if (as === 'li') {
    return (
      <div ref={containerRef} className="w-full">
        <li ref={textRef as React.RefObject<HTMLLIElement>} className={`${className} ${textAlign}`} style={{ color: textColor }}>
          {children}
        </li>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full">
      <p ref={textRef as React.RefObject<HTMLParagraphElement>} className={`${className} ${textAlign}`} style={{ color: textColor }}>
        {children}
      </p>
    </div>
  );
};

export const AnimatedListItem: FC<{
  children: ReactNode;
  direction: 'left' | 'right';
  textColor?: string;
  textAlign?: string;
  className?: string;
}> = ({
  children,
  direction,
  textColor = '#1e1e1e',
  textAlign = '',
  className = ''
}) => {
    return (
      <AnimatedText as="li" className={`mb-2 leading-relaxed ${className}`} direction={direction} textColor={textColor} textAlign={textAlign}>
        {children}
      </AnimatedText>
    );
  };

export const AnimatedParagraph: FC<{
  children: ReactNode;
  direction: 'left' | 'right';
  textColor?: string;
  textAlign?: string;
  className?: string;
}> = ({
  children,
  direction,
  textColor = '#1e1e1e',
  textAlign = '',
  className = ''
}) => {
    return (
      <AnimatedText as="p" className={`text-xl md:text-2xl mb-5 leading-relaxed ${className}`} direction={direction} textColor={textColor} textAlign={textAlign}>
        {children}
      </AnimatedText>
    );
  };

export default AnimatedText;