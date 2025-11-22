'use client';

import { FC, ReactNode, ReactElement } from 'react';
import { RichTextField, isFilled } from '@prismicio/client';
import { PrismicRichText, JSXMapSerializer } from '@prismicio/react';
import Image from 'next/image';
import TransitionLink from '@/animations/TransitionLink';
import MemoizedAnimatedSubs from '@/animations/AnimatedSubs';
import { AnimatedListItem, AnimatedParagraph } from '@/animations/AnimatedText';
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

/**
 * Extracts plain text from React children
 */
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

export interface RichTextConfig {
  textColor?: string;
  direction?: 'left' | 'right';
  textAlign?: TextAlignment | string; // Allow both for backward compatibility
  animated?: boolean;
  maxWidth?: string;
  headingFont?: FontFamily | string;
  bodyFont?: FontFamily | string;
  preset?: TypographyPreset;
  responsive?: boolean;
}

export interface RichTextProps {
  field: RichTextField;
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

/**
 * Helper to resolve font class from config value
 */
const resolveFontClass = (font: string | undefined, fallback: FontFamily): string => {
  if (!font) return FONT_FAMILIES[fallback];

  // Already a class
  if (font.startsWith('font-')) return font;

  // Try to get from FONT_FAMILIES
  return FONT_FAMILIES[font as FontFamily] || FONT_FAMILIES[fallback];
};

/**
 * Helper to resolve alignment class
 */
const resolveAlignClass = (align: string | undefined): string => {
  if (!align) return TEXT_ALIGNMENTS.left;

  // Already a class
  if (align.startsWith('text-')) return align;

  // Try to get from TEXT_ALIGNMENTS
  return TEXT_ALIGNMENTS[align as TextAlignment] || TEXT_ALIGNMENTS.left;
};

export const RichText: FC<RichTextProps> = ({ field, config = {}, customComponents = {} }) => {
  // Normalize field for backward compatibility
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

  // Apply preset if specified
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
    responsive
  } = mergedConfig;

  const headingFontClass = resolveFontClass(headingFont, 'switzer');
  const bodyFontClass = resolveFontClass(bodyFont, 'inter');
  const textAlignClass = resolveAlignClass(textAlign);

  const createHeading = (
    tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
    sizeKey: keyof typeof TYPOGRAPHY_SIZES
  ) => {
    const Component = ({ children }: { children: ReactNode }) => {
      const sizeClasses = responsive ? TYPOGRAPHY_SIZES[sizeKey].className : '';
      const fontSize = responsive
        ? { fontSize: TYPOGRAPHY_SIZES[sizeKey].style }
        : { fontSize: TYPOGRAPHY_SIZES[sizeKey].style.replace('clamp(', '').split(',')[2].replace(')', '').trim() };

      const className = `${headingFontClass} font-medium ${textAlignClass} ${sizeClasses} leading-tight`;
      const style = { ...fontSize, lineHeight: '1.1', color: textColor, maxWidth };

      if (!animated) {
        const Tag = tag;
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
      const sizeClasses = responsive ? TYPOGRAPHY_SIZES.body.className : '';
      const fontSize = responsive
        ? { fontSize: TYPOGRAPHY_SIZES.body.style }
        : { fontSize: '18px' };

      if (!animated) {
        return (
          <p className={`${bodyFontClass} mb-3 sm:mb-5 ${textAlignClass} ${sizeClasses} leading-relaxed`} style={{ ...fontSize, lineHeight: '1.6', color: textColor }}  >
            {children}
          </p>
        );
      }

      return (
        <AnimatedParagraph direction={direction || 'left'} textColor={textColor} textAlign={textAlignClass} className={`${bodyFontClass} ${sizeClasses}`}   >
          {children}
        </AnimatedParagraph>
      );
    },

    listItem: ({ children }) => {
      const sizeClasses = responsive ? TYPOGRAPHY_SIZES.body.className : '';

      if (!animated) {
        return (
          <li className={`${bodyFontClass} mb-2 ${sizeClasses}`} style={{ color: textColor }}>
            {children}
          </li>
        );
      }

      return (
        <AnimatedListItem direction={direction || 'left'} textColor={textColor} textAlign={textAlignClass} className={`${bodyFontClass} ${sizeClasses}`}>
          {children}
        </AnimatedListItem>
      );
    },

    oListItem: ({ children }) => {
      const sizeClasses = responsive ? TYPOGRAPHY_SIZES.body.className : '';

      if (!animated) {
        return (
          <li className={`${bodyFontClass} mb-2 ${sizeClasses}`} style={{ color: textColor }}>
            {children}
          </li>
        );
      }

      return (
        <AnimatedListItem
          direction={direction || 'left'}
          textColor={textColor}
          textAlign={textAlignClass}
          className={`${bodyFontClass} ${sizeClasses}`}
        >
          {children}
        </AnimatedListItem>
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

      // Quote styling
      if (label === "quote") {
        const quoteSize = responsive ? 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl' : 'text-5xl';
        return (
          <blockquote className={`my-6 sm:my-8 max-w-3xl ${headingFontClass} font-bold leading-tight ${textAlignClass} ${quoteSize}`} style={{ color: textColor }}>
            <span className="text-4xl sm:text-5xl font-extrabold">&quot;</span>
            {children}
            <span className="text-4xl sm:text-5xl font-extrabold">&quot;</span>
          </blockquote>
        );
      }

      // Highlight
      if (label === "highlight") {
        return <span className="bg-yellow-200/50 px-1 rounded">{children}</span>;
      }

      // Simple alignment
      if (label?.startsWith('align-')) {
        const alignment = label.replace('align-', '');
        const alignClass = TEXT_ALIGNMENTS[alignment as TextAlignment] || '';
        return <span className={`block ${alignClass}`}>{children}</span>;
      }

      // Encoded labels: alignment-fontFamily-weight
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
