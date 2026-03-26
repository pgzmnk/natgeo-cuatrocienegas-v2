'use client';

import { FC, ReactNode, ReactElement, Fragment, isValidElement, cloneElement } from 'react';
import { RichTextField, isFilled } from '@prismicio/client';
import { PrismicRichText, JSXMapSerializer } from '@prismicio/react';
import Image from 'next/image';
import TransitionLink from '@/animations/TransitionLink';
import MemoizedAnimatedSubs from '@/animations/AnimatedSubs';
import {
  FONT_FAMILIES,
  FONT_WEIGHTS,
  TEXT_ALIGNMENTS,
  TYPOGRAPHY_SIZES,
  TYPOGRAPHY_SIZES_DISPLAY,
  TYPOGRAPHY_PRESETS,
  type FontFamily,
  type FontWeight,
  type TextAlignment,
  type TypographyPreset
} from '@/config/typography';

interface ElementProps {
  children?: ReactNode;
  [key: string]: unknown;
}

export const extractTextFromChildren = (children: ReactNode): string => {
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
    const element = children as ReactElement<ElementProps>;
    return extractTextFromChildren(element.props?.children);
  }

  return '';
};

type LineBreakSeg =
  | { kind: 'text'; value: string }
  | { kind: 'node'; node: ReactNode };

/** Coalesce adjacent string/number siblings; insert space only when Prismic omitted it (same as extractTextFromChildren). */
const buildLineBreakSegments = (arr: ReactNode[]): LineBreakSeg[] => {
  const segs: LineBreakSeg[] = [];
  let buf: string | null = null;

  const flushBuf = () => {
    if (buf !== null && buf.length > 0) {
      segs.push({ kind: 'text', value: buf });
    }
    buf = null;
  };

  for (const child of arr) {
    if (typeof child === 'string' || typeof child === 'number') {
      const s = String(child);
      if (!s) continue;
      if (buf === null) {
        buf = s;
      } else {
        const prevEndsWithSpace = /\s$/.test(buf);
        const currentStartsWithSpace = /^\s/.test(s);
        if (!prevEndsWithSpace && !currentStartsWithSpace) {
          buf += ' ';
        }
        buf += s;
      }
    } else {
      flushBuf();
      if (child != null && child !== false) {
        segs.push({ kind: 'node', node: child });
      }
    }
  }
  flushBuf();
  return segs;
};

const firstTextChar = (node: ReactNode): string | null => {
  if (node == null || typeof node === 'boolean') return null;
  if (typeof node === 'string' || typeof node === 'number') {
    const t = String(node);
    return t.length > 0 ? t[0]! : null;
  }
  if (Array.isArray(node)) {
    for (const x of node) {
      const c = firstTextChar(x);
      if (c !== null) return c;
    }
    return null;
  }
  if (isValidElement<ElementProps>(node)) {
    return firstTextChar((node as ReactElement<ElementProps>).props?.children);
  }
  return null;
};

const lastTextChar = (node: ReactNode): string | null => {
  if (node == null || typeof node === 'boolean') return null;
  if (typeof node === 'string' || typeof node === 'number') {
    const t = String(node);
    return t.length > 0 ? t[t.length - 1]! : null;
  }
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      const c = lastTextChar(node[i]);
      if (c !== null) return c;
    }
    return null;
  }
  if (isValidElement<ElementProps>(node)) {
    return lastTextChar((node as ReactElement<ElementProps>).props?.children);
  }
  return null;
};

const needsSpaceBetweenSegments = (prev: LineBreakSeg, next: LineBreakSeg): boolean => {
  const a =
    prev.kind === 'text'
      ? (prev.value.length > 0 ? prev.value[prev.value.length - 1]! : null)
      : lastTextChar(prev.node);
  const b =
    next.kind === 'text'
      ? (next.value.length > 0 ? next.value[0]! : null)
      : firstTextChar(next.node);
  if (a === null || b === null) return false;
  if (/\s/.test(a)) return false;
  if (/\s/.test(b)) return false;
  return true;
};

/** Split on `\n` only; unique keys so multiple text runs in one paragraph do not reuse `br` keys (avoids broken line breaks). */
const textToLineBreakNodes = (text: string, brKeyRef: { n: number }): ReactNode => {
  if (!text.includes('\n')) return text;
  const parts = text.split('\n');
  const nodes: ReactNode[] = [];
  parts.forEach((part, index) => {
    if (index > 0) {
      nodes.push(<br key={`rwl-br-${brKeyRef.n++}`} />);
    }
    if (part.length === 0) {
      nodes.push(<br key={`rwl-br-${brKeyRef.n++}`} />);
    } else {
      nodes.push(part);
    }
  });
  return nodes;
};

const renderLineBreakArray = (arr: ReactNode[], brKeyRef: { n: number }): ReactNode => {
  const segs = buildLineBreakSegments(arr);
  if (segs.length === 0) return null;
  if (segs.length === 1) {
    const only = segs[0]!;
    if (only.kind === 'text') {
      return textToLineBreakNodes(only.value, brKeyRef);
    }
    return renderWithLineBreaksInner(only.node, brKeyRef);
  }

  const out: ReactNode[] = [];
  let fragKey = 0;
  segs.forEach((seg, i) => {
    if (i > 0 && needsSpaceBetweenSegments(segs[i - 1]!, seg)) {
      out.push(' ');
    }
    if (seg.kind === 'text') {
      const p = textToLineBreakNodes(seg.value, brKeyRef);
      if (Array.isArray(p)) {
        out.push(...p);
      } else {
        out.push(p);
      }
    } else {
      out.push(
        <Fragment key={`rwl-f-${fragKey++}`}>
          {renderWithLineBreaksInner(seg.node, brKeyRef)}
        </Fragment>
      );
    }
  });
  return out;
};

const renderWithLineBreaksInner = (children: ReactNode, brKeyRef: { n: number }): ReactNode => {
  if (typeof children === 'string' || typeof children === 'number') {
    return textToLineBreakNodes(String(children), brKeyRef);
  }
  if (Array.isArray(children)) {
    return renderLineBreakArray(children, brKeyRef);
  }
  if (isValidElement<ElementProps>(children)) {
    const element = children as ReactElement<ElementProps>;
    const withProcessedChildren = renderWithLineBreaksInner(element.props?.children, brKeyRef);
    return cloneElement(element, element.props, withProcessedChildren);
  }
  return children;
};

// Recursively walk children: `\n` → <br />, preserve `\n\n` empty lines, re-insert
// missing spaces between words (including across inline markup) like extractTextFromChildren.
const renderWithLineBreaks = (children: ReactNode): ReactNode =>
  renderWithLineBreaksInner(children, { n: 0 });

// Check if children contains inline React elements (bold, italic, links, etc.)
const hasInlineElements = (children: ReactNode): boolean => {
  if (Array.isArray(children)) {
    return children.some(child =>
      child && typeof child === 'object' && 'type' in child
    );
  }
  return children !== null && typeof children === 'object' && 'type' in (children as object);
};

export interface RichTextConfig {
  textColor?: string;
  direction?: 'left' | 'right';
  textAlign?: TextAlignment | string;
  animated?: boolean;
  maxWidth?: string;
  headingFont?: FontFamily | string;
  bodyFont?: FontFamily | string;
  preset?: TypographyPreset;
  responsive?: boolean;
  sizeMode?: 'article' | 'display';
  headingMargins?: boolean;
}

export interface RichTextProps {
  field: RichTextField | string;
  config?: RichTextConfig;
  customComponents?: JSXMapSerializer;
}

const defaultConfig: RichTextConfig = {
  textColor: '#1e1e1e',
  direction: 'left',
  textAlign: 'left',
  animated: true,
  maxWidth: '65ch',
  headingFont: 'switzer',
  bodyFont: 'inter',
  responsive: true,
  sizeMode: 'article',
  headingMargins: false,
};

const resolveFontClass = (font: string | undefined, fallback: FontFamily): string => {
  if (!font) return FONT_FAMILIES[fallback];
  if (font.startsWith('font-')) return font;
  return FONT_FAMILIES[font as FontFamily] || FONT_FAMILIES[fallback];
};

const resolveAlignClass = (align: string | undefined): string => {
  if (!align) return TEXT_ALIGNMENTS.left;
  if (align.startsWith('text-')) return align;
  return TEXT_ALIGNMENTS[align as TextAlignment] || TEXT_ALIGNMENTS.left;
};

export const RichText: FC<RichTextProps> = ({ field, config = {}, customComponents = {} }) => {
  const normalizedField = (() => {
    if (!field) return [];
    if (typeof field === 'string') {
      return [{ type: 'paragraph', text: field, spans: [] }];
    }
    return field;
  })() as RichTextField;

  if (!isFilled.richText(normalizedField)) {
    return null;
  }

  const presetConfig = config.preset ? TYPOGRAPHY_PRESETS[config.preset] : {};
  const mergedConfig = { ...defaultConfig, ...presetConfig, ...config };

  const {
    textColor,
    direction,
    textAlign,
    animated,
    maxWidth,
    headingFont,
    bodyFont,
    sizeMode,
    headingMargins
  } = mergedConfig;

  const headingFontClass = resolveFontClass(headingFont, 'switzer');
  const bodyFontClass = resolveFontClass(bodyFont, 'inter');
  const textAlignClass = resolveAlignClass(textAlign);
  const sizes = sizeMode === 'display' ? TYPOGRAPHY_SIZES_DISPLAY : TYPOGRAPHY_SIZES;

  const createHeading = (
    tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
    sizeKey: keyof typeof TYPOGRAPHY_SIZES | keyof typeof TYPOGRAPHY_SIZES_DISPLAY
  ) => {
    const Component = ({ children }: { children: ReactNode }) => {
      // For center alignment: center block and remove inner max-width (container already has max-width)
      const isCentered = textAlign === 'center';
      const centerClass = isCentered ? 'mx-auto' : '';
      const effectiveMaxWidth = isCentered ? undefined : maxWidth;
      const marginClasses = headingMargins ? ({
        h1: 'first:mt-0 mt-10 sm:mt-14 mb-4 sm:mb-5',
        h2: 'first:mt-0 mt-8 sm:mt-12 mb-3 sm:mb-5',
        h3: 'first:mt-0 mt-6 sm:mt-10 mb-3 sm:mb-4',
        h4: 'first:mt-0 mt-5 sm:mt-8 mb-2 sm:mb-3',
        h5: 'first:mt-0 mt-4 sm:mt-6 mb-2 sm:mb-3',
        h6: 'first:mt-0 mt-3 sm:mt-5 mb-1.5 sm:mb-2',
      }[tag] || '') : '';
      const headingLineHeight = headingMargins ? '1.2' : '1.1';
      const className = `${headingFontClass} font-medium ${textAlignClass} ${centerClass} leading-tight ${marginClasses}`;
      const style = { fontSize: sizes[sizeKey], lineHeight: headingLineHeight, color: textColor, maxWidth: effectiveMaxWidth };
      const Tag = tag;

      // If not animated or has inline elements (bold, italic, etc.), render directly to preserve formatting
      if (!animated || hasInlineElements(children)) {
        return <Tag className={className} style={style}>{children}</Tag>;
      }

      return (
        <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as={tag} className={className} style={style} direction={direction} once={true} />
      );
    };
    Component.displayName = `RichText${tag.charAt(0).toUpperCase() + tag.slice(1)}`;
    return Component;
  };

  const defaultComponents: JSXMapSerializer = {
    heading1: createHeading('h1', 'h1'),
    heading2: createHeading('h2', 'h2'),
    heading3: createHeading('h3', 'h3'),
    heading4: createHeading('h4', 'h4'),
    heading5: createHeading('h5', 'h5'),
    heading6: createHeading('h6', 'h6'),

    paragraph: ({ children }) => {
      // Blank paragraphs from Prismic ({ type: "paragraph", text: "", spans: [] }) arrive
      // as a React Fragment wrapping an empty string. Detect by extracting text content.
      if (!extractTextFromChildren(children)) {
        return <br />;
      }

      // For center alignment: center block and remove inner max-width (container already has max-width)
      const isCentered = textAlign === 'center';
      const centerClass = isCentered ? 'mx-auto' : '';
      const effectiveMaxWidth = isCentered ? undefined : maxWidth;
      const spacingClass = headingMargins ? 'mb-5 sm:mb-6' : 'mb-3 sm:mb-5';
      const bodyLineHeight = headingMargins ? '1.75' : '1.6';
      const bodyFontSize = headingMargins ? 'clamp(1rem, 1vw + 0.25rem, 1.125rem)' : sizes.body;
      const className = `${bodyFontClass} ${spacingClass} ${textAlignClass} ${centerClass} leading-relaxed`;
      const style = { fontSize: bodyFontSize, lineHeight: bodyLineHeight, color: textColor, maxWidth: effectiveMaxWidth };

      // If not animated, render with explicit <br /> elements for Prismic soft line breaks
      // while preserving any inline formatting.
      if (!animated) {
        return (
          <p className={className} style={style}>
            {renderWithLineBreaks(children)}
          </p>
        );
      }

      // If animated but has inline elements (bold, italic, etc.), render directly to preserve formatting
      if (hasInlineElements(children)) {
        return (
          <p className={className} style={style}>
            {children}
          </p>
        );
      }

      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="p"
          className={className}
          style={style}
          direction={direction}
          once={true}
        />
      );
    },

    listItem: ({ children }) => {
      const listLineHeight = headingMargins ? '1.75' : '1.6';
      const listFontSize = headingMargins ? 'clamp(1rem, 1vw + 0.25rem, 1.125rem)' : sizes.body;
      const className = `${bodyFontClass} mb-2.5 leading-relaxed`;
      const style = { fontSize: listFontSize, lineHeight: listLineHeight, color: textColor };

      // If not animated or has inline elements, render directly to preserve formatting
      if (!animated || hasInlineElements(children)) {
        return <li className={className} style={style}>{children}</li>;
      }

      return (
        <li className={className} style={style}>
          <MemoizedAnimatedSubs
            phrase={extractTextFromChildren(children)}
            as="span"
            direction={direction}
            once={true}
          />
        </li>
      );
    },

    oListItem: ({ children }) => {
      const listLineHeight = headingMargins ? '1.75' : '1.6';
      const listFontSize = headingMargins ? 'clamp(1rem, 1vw + 0.25rem, 1.125rem)' : sizes.body;
      const className = `${bodyFontClass} mb-2.5 leading-relaxed`;
      const style = { fontSize: listFontSize, lineHeight: listLineHeight, color: textColor };

      // If not animated or has inline elements, render directly to preserve formatting
      if (!animated || hasInlineElements(children)) {
        return <li className={className} style={style}>{children}</li>;
      }

      return (
        <li className={className} style={style}>
          <MemoizedAnimatedSubs
            phrase={extractTextFromChildren(children)}
            as="span"
            direction={direction}
            once={true}
          />
        </li>
      );
    },

    preformatted: ({ children }) => (
      <pre className="bg-gray-100 rounded-lg p-3 sm:p-4 overflow-x-auto mb-3 sm:mb-5 text-sm md:text-base" style={{ color: textColor }}>
        <code>{children}</code>
      </pre>
    ),

    strong: ({ children }) => (
      <strong className="font-bold" style={{ fontWeight: 700, color: textColor }}>
        {children}
      </strong>
    ),

    em: ({ children }) => (
      <em className="italic" style={{ fontStyle: 'italic', color: textColor }}>
        {children}
      </em>
    ),

    list: ({ children }) => {
      const listSpacing = headingMargins ? 'mb-5 sm:mb-6' : 'mb-3 sm:mb-5';
      return <ul className={`list-disc pl-5 sm:pl-7 ${listSpacing} space-y-2.5`}>{children}</ul>;
    },

    oList: ({ children }) => {
      const listSpacing = headingMargins ? 'mb-5 sm:mb-6' : 'mb-3 sm:mb-5';
      return <ol className={`list-decimal pl-5 sm:pl-7 ${listSpacing} space-y-2.5`}>{children}</ol>;
    },

    embed: ({ node }) => (
      <div className="my-8 sm:my-12 relative pb-[56.25%] h-0 overflow-hidden rounded-lg shadow-md">
        <iframe src={node.oembed.embed_url} className="absolute top-0 left-0 w-full h-full" frameBorder="0" allowFullScreen />
      </div>
    ),

    image: ({ node }) => (
      <div className="my-8 sm:my-12 relative w-full" style={{ aspectRatio: '16/9' }}>
        <Image src={node.url} alt={node.alt || ''} fill className="object-cover rounded-lg" sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 70vw" />
      </div>
    ),

    hyperlink: ({ children, node }) => {
      const href = 'url' in node.data && node.data.url ? node.data.url : '#';
      const target = 'target' in node.data ? node.data.target : undefined;
      const rel = target === "_blank" ? "noopener noreferrer" : undefined;

      return (
        <TransitionLink href={href} target={target} rel={rel} className="underline underline-offset-2 transition-colors duration-200 hover:opacity-80" style={{ color: textColor }}>
          {animated ? (
            <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="span" direction={direction} once={true} />
          ) : (
            children
          )}
        </TransitionLink>
      );
    },

    label: ({ children, node }) => {
      const label = node.data.label;

      if (label === "quote") {
        return (
          <blockquote className="inline" style={{ color: textColor }}>
            <span className="font-bold">&ldquo;</span>
            {children}
            <span className="font-bold">&rdquo;</span>
          </blockquote>
        );
      }

      if (label === "highlight") {
        return <span className="bg-yellow-200/50 px-1 rounded">{children}</span>;
      }

      if (label?.startsWith('align-')) {
        const alignment = label.replace('align-', '');
        const alignClass = TEXT_ALIGNMENTS[alignment as TextAlignment] || '';
        return <span className={`block ${alignClass}`}>{children}</span>;
      }

      // Handle font-only labels (e.g., "poppins", "switzer", "inter")
      if (label && FONT_FAMILIES[label as FontFamily]) {
        const fontClass = FONT_FAMILIES[label as FontFamily];
        return <span className={fontClass} style={{ color: textColor }}>{children}</span>;
      }

      if (label?.includes('-')) {
        const [alignment, fontFamily, weight] = label.split('-');
        const alignClass = TEXT_ALIGNMENTS[alignment as TextAlignment] || '';
        const fontClass = FONT_FAMILIES[fontFamily as FontFamily] || '';
        const weightClass = FONT_WEIGHTS[weight as FontWeight] || '';

        return (
          <span className={`block ${alignClass} ${fontClass} ${weightClass}`} style={{ color: textColor }}>
            {children}
          </span>
        );
      }

      return <span>{children}</span>;
    },
  };

  const components = { ...defaultComponents, ...customComponents };

  return <PrismicRichText field={normalizedField} components={components} />;
};

export default RichText;
