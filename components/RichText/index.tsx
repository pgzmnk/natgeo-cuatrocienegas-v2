'use client';

import { FC, ReactNode, ReactElement } from 'react';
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
    return children.map(child => extractTextFromChildren(child)).join('');
  }
  if (children && typeof children === 'object' && 'props' in children) {
    const element = children as ReactElement<ElementProps>;
    return extractTextFromChildren(element.props?.children);
  }
  return '';
};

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
  responsive: true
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
    bodyFont
  } = mergedConfig;

  const headingFontClass = resolveFontClass(headingFont, 'switzer');
  const bodyFontClass = resolveFontClass(bodyFont, 'inter');
  const textAlignClass = resolveAlignClass(textAlign);

  const createHeading = (
    tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
    sizeKey: keyof typeof TYPOGRAPHY_SIZES
  ) => {
    const Component = ({ children }: { children: ReactNode }) => {
      // For center alignment: center block and remove inner max-width (container already has max-width)
      const isCentered = textAlign === 'center';
      const centerClass = isCentered ? 'mx-auto' : '';
      const effectiveMaxWidth = isCentered ? undefined : maxWidth;
      const className = `${headingFontClass} font-medium ${textAlignClass} ${centerClass} leading-tight`;
      const style = { fontSize: TYPOGRAPHY_SIZES[sizeKey], lineHeight: '1.1', color: textColor, maxWidth: effectiveMaxWidth };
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
      // For center alignment: center block and remove inner max-width (container already has max-width)
      const isCentered = textAlign === 'center';
      const centerClass = isCentered ? 'mx-auto' : '';
      const effectiveMaxWidth = isCentered ? undefined : maxWidth;
      const className = `${bodyFontClass} mb-3 sm:mb-5 ${textAlignClass} ${centerClass} leading-relaxed`;
      const style = { fontSize: TYPOGRAPHY_SIZES.body, lineHeight: '1.6', color: textColor, maxWidth: effectiveMaxWidth };

      // If not animated or has inline elements (bold, italic, etc.), render directly to preserve formatting
      if (!animated || hasInlineElements(children)) {
        return <p className={className} style={style}>{children}</p>;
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
      const className = `${bodyFontClass} mb-2 leading-relaxed`;
      const style = { fontSize: TYPOGRAPHY_SIZES.body, color: textColor };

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
      const className = `${bodyFontClass} mb-2 leading-relaxed`;
      const style = { fontSize: TYPOGRAPHY_SIZES.body, color: textColor };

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
      <em className="italic" style={{ fontStyle: 'italic', color: textColor, opacity: 0.9 }}>
        {children}
      </em>
    ),

    list: ({ children }) => (
      <ul className="list-disc pl-4 sm:pl-6 mb-3 sm:mb-5 space-y-2">{children}</ul>
    ),

    oList: ({ children }) => (
      <ol className="list-decimal pl-4 sm:pl-6 mb-3 sm:mb-5 space-y-2">{children}</ol>
    ),

    embed: ({ node }) => (
      <div className="my-6 sm:my-8 relative pb-[56.25%] h-0 overflow-hidden rounded-lg shadow-md">
        <iframe src={node.oembed.embed_url} className="absolute top-0 left-0 w-full h-full" frameBorder="0" allowFullScreen />
      </div>
    ),

    image: ({ node }) => (
      <div className="my-6 sm:my-8 relative w-full" style={{ aspectRatio: '16/9' }}>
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
        const isCentered = textAlign === 'center';
        const centerClass = isCentered ? 'mx-auto' : '';
        const maxWidthClass = isCentered ? '' : 'max-w-3xl';
        return (
          <blockquote className={`my-6 sm:my-8 ${maxWidthClass} ${centerClass} ${headingFontClass} font-bold leading-tight ${textAlignClass}`} style={{ fontSize: 'clamp(1.5rem, 3vw + 0.5rem, 3rem)', color: textColor }}>
            <span className="font-extrabold" style={{ fontSize: 'clamp(2rem, 4vw + 0.5rem, 3.5rem)' }}>&quot;</span>
            {children}
            <span className="font-extrabold" style={{ fontSize: 'clamp(2rem, 4vw + 0.5rem, 3.5rem)' }}>&quot;</span>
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
