'use client';

import { FC, ReactNode, ReactElement } from 'react';
import { RichTextField, isFilled } from '@prismicio/client';
import { PrismicRichText, JSXMapSerializer } from '@prismicio/react';
import Image from 'next/image';
import TransitionLink from '@/animations/TransitionLink';
import MemoizedAnimatedSubs from '@/animations/AnimatedSubs';
import { AnimatedListItem, AnimatedParagraph } from '@/animations/AnimatedText';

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

export interface RichTextConfig {
  textColor?: string;
  direction?: 'left' | 'right';
  textAlign?: 'text-left' | 'text-center' | 'text-right';
  animated?: boolean;
  maxWidth?: string;
  headingFont?: string;
  bodyFont?: string;
}

export interface RichTextProps {
  field: RichTextField;
  config?: RichTextConfig;
  customComponents?: JSXMapSerializer;
}

const defaultConfig: RichTextConfig = {
  textColor: '#1e1e1e',
  direction: 'left',
  textAlign: 'text-left',
  animated: true,
  maxWidth: '650px',
  headingFont: 'font-switzer',
  bodyFont: 'font-inter'
};

export const RichText: FC<RichTextProps> = ({ field, config = {}, customComponents = {} }) => {
  // Handle backward compatibility: if field is a string, convert to RichTextField format
  const normalizedField = (() => {
    if (!field) return [];
    if (typeof field === 'string') {
      return field ? [{ type: 'paragraph', text: field, spans: [] }] : [];
    }
    return field;
  })() as RichTextField;

  // Don't render if field is empty
  if (!isFilled.richText(normalizedField)) {
    return null;
  }

  const mergedConfig = { ...defaultConfig, ...config };
  const {
    textColor,
    direction,
    textAlign,
    animated,
    maxWidth,
    headingFont,
    bodyFont
  } = mergedConfig;

  const defaultComponents: JSXMapSerializer = {
    heading1: ({ children }) => {
      if (!animated) {
        return <h1 className={`${headingFont} font-[500] mb-6 ${textAlign}`} style={{ fontSize: '90px', lineHeight: '1.1', color: textColor }}>{children}</h1>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h1"
          className={`${headingFont} font-[500] mb-6 ${textAlign}`}
          style={{ fontSize: '90px', lineHeight: '1.1', color: textColor }}
          direction={direction}
          once={true}
        />
      );
    },

    heading2: ({ children }) => {
      if (!animated) {
        return <h2 className={`${headingFont} font-[500] mb-5 mt-8 ${textAlign}`} style={{ fontSize: '72px', lineHeight: '1.1', color: textColor, maxWidth }}>{children}</h2>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h2"
          className={`${headingFont} font-[500] mb-5 mt-8 ${textAlign}`}
          style={{ fontSize: '72px', lineHeight: '1.1', color: textColor, maxWidth }}
          direction={direction}
          once={true}
        />
      );
    },

    heading3: ({ children }) => {
      if (!animated) {
        return <h3 className={`${headingFont} font-[500] mb-4 mt-6 ${textAlign}`} style={{ fontSize: '56px', lineHeight: '1.1', color: textColor, maxWidth }}>{children}</h3>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h3"
          className={`${headingFont} font-[500] mb-4 mt-6 ${textAlign}`}
          style={{ fontSize: '56px', lineHeight: '1.1', color: textColor, maxWidth }}
          direction={direction}
          once={true}
        />
      );
    },

    heading4: ({ children }) => {
      if (!animated) {
        return <h4 className={`font-medium ${bodyFont} mb-3 mt-5 ${textAlign}`} style={{ fontSize: '40px', lineHeight: '1.1', color: textColor, maxWidth }}>{children}</h4>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h4"
          className={`font-medium ${bodyFont} mb-3 mt-5 ${textAlign}`}
          style={{ fontSize: '40px', lineHeight: '1.1', color: textColor, maxWidth }}
          direction={direction}
          once={true}
        />
      );
    },

    heading5: ({ children }) => {
      if (!animated) {
        return <h5 className={`font-medium ${bodyFont} mb-3 mt-4 ${textAlign}`} style={{ fontSize: '32px', lineHeight: '1.1', color: textColor, maxWidth }}>{children}</h5>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h5"
          className={`font-medium ${bodyFont} mb-3 mt-4 ${textAlign}`}
          style={{ fontSize: '32px', lineHeight: '1.1', color: textColor, maxWidth }}
          direction={direction}
          once={true}
        />
      );
    },

    heading6: ({ children }) => {
      if (!animated) {
        return <h6 className={`font-medium ${bodyFont} mb-2 mt-4 ${textAlign}`} style={{ fontSize: '24px', lineHeight: '1.1', color: textColor, maxWidth }}>{children}</h6>;
      }
      return (
        <MemoizedAnimatedSubs
          phrase={extractTextFromChildren(children)}
          as="h6"
          className={`font-medium ${bodyFont} mb-2 mt-4 ${textAlign}`}
          style={{ fontSize: '24px', lineHeight: '1.1', color: textColor, maxWidth }}
          direction={direction}
          once={true}
        />
      );
    },

    paragraph: ({ children }) => {
      if (!animated) {
        return <p className={`${bodyFont} mb-5 ${textAlign}`} style={{ fontSize: '18px', lineHeight: '1.1', color: textColor }}>{children}</p>;
      }
      return (
        <AnimatedParagraph
          direction={direction as 'left' | 'right'}
          textColor={textColor}
          textAlign={textAlign as 'text-left' | 'text-center' | 'text-right'}
          className={bodyFont}
        >
          {children}
        </AnimatedParagraph>
      );
    },

    preformatted: ({ children }) => (
      <pre className="bg-gray-100 rounded-lg p-4 overflow-x-auto mb-5 text-sm md:text-base" style={{ color: textColor }}>
        <code>{children}</code>
      </pre>
    ),

    strong: ({ children }) => (
      <strong className="!font-extrabold !font-bold" style={{ fontWeight: 900, color: textColor }}>
        {children}
      </strong>
    ),

    em: ({ children }) => (
      <em className="!italic" style={{ fontStyle: 'italic', color: textColor, opacity: 0.9 }}>
        {children}
      </em>
    ),

    listItem: ({ children }) => {
      if (!animated) {
        return <li className={`${bodyFont} mb-2`} style={{ color: textColor }}>{children}</li>;
      }
      return (
        <AnimatedListItem
          direction={direction as 'left' | 'right'}
          textColor={textColor}
          textAlign={textAlign as 'text-left' | 'text-center' | 'text-right'}
          className={bodyFont}
        >
          {children}
        </AnimatedListItem>
      );
    },

    oListItem: ({ children }) => {
      if (!animated) {
        return <li className={`${bodyFont} mb-2`} style={{ color: textColor }}>{children}</li>;
      }
      return (
        <AnimatedListItem
          direction={direction as 'left' | 'right'}
          textColor={textColor}
          textAlign={textAlign as 'text-left' | 'text-center' | 'text-right'}
          className={bodyFont}
        >
          {children}
        </AnimatedListItem>
      );
    },

    list: ({ children }) => (
      <ul className="list-disc pl-6 mb-5 space-y-2">
        {children}
      </ul>
    ),

    oList: ({ children }) => (
      <ol className="list-decimal pl-6 mb-5 space-y-2">
        {children}
      </ol>
    ),

    embed: ({ node }) => (
      <div className="my-8 relative pb-[56.25%] h-0 overflow-hidden rounded-lg shadow-md -mx-4 sm:-mx-6 lg:-mx-8">
        <iframe
          src={node.oembed.embed_url}
          className="absolute top-0 left-0 w-full h-full"
          frameBorder="0"
          allowFullScreen
        />
      </div>
    ),

    image: ({ node }) => (
      <div className="my-8 -mx-4 sm:-mx-6 lg:-mx-8 relative w-full" style={{ aspectRatio: '16/9' }}>
        <Image
          src={node.url}
          alt={node.alt || ''}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
      </div>
    ),

    hyperlink: ({ children, node }) => {
      const href = 'url' in node.data && node.data.url ? node.data.url : '#';
      const target = 'target' in node.data ? node.data.target : undefined;
      const rel = target === "_blank" ? "noopener noreferrer" : undefined;

      if (!animated) {
        return (
          <TransitionLink
            href={href}
            rel={rel}
            className="underline transition-colors duration-200"
            style={{ color: textColor }}
          >
            {children}
          </TransitionLink>
        );
      }

      return (
        <TransitionLink
          href={href}
          rel={rel}
          className="underline transition-colors duration-200"
          style={{ color: textColor }}
        >
          <MemoizedAnimatedSubs
            phrase={extractTextFromChildren(children)}
            as="span"
            direction={direction}
            once={true}
          />
        </TransitionLink>
      );
    },

    label: ({ children, node }) => {
      const label = node.data.label;

      // Quote styling
      if (label === "quote") {
        return (
          <blockquote className={`my-8 max-w-3xl ${headingFont} font-bold leading-tight ${textAlign}`} style={{ fontSize: '48px', color: textColor }}>
            <span className="text-5xl font-extrabold">&quot;</span>
            {children}
            <span className="text-5xl font-extrabold">&quot;</span>
          </blockquote>
        );
      }

      // Highlight styling
      if (label === "highlight") {
        return <span className="bg-yellow-200 px-1 rounded">{children}</span>;
      }

      // Simple alignment labels
      if (label === "align-left") {
        return <span className="block text-left">{children}</span>;
      }

      if (label === "align-center") {
        return <span className="block text-center">{children}</span>;
      }

      if (label === "align-right") {
        return <span className="block text-right">{children}</span>;
      }

      // Encoded labels: alignment-fontFamily-weight
      // Format: "left-switzer-normal", "center-bamba-bold", etc.
      if (label.includes('-')) {
        const [alignment, fontFamily, weight] = label.split('-');

        const alignmentMap: Record<string, string> = {
          'left': 'text-left',
          'center': 'text-center',
          'right': 'text-right'
        };

        const fontMap: Record<string, string> = {
          'switzer': 'font-switzer',
          'bamba': 'font-bamba-bold',
          'averia': 'font-averia-serif-libre',
          'inter': 'font-inter'
        };

        const weightMap: Record<string, string> = {
          'normal': 'font-normal',
          'bold': 'font-bold',
          'light': 'font-light',
          'medium': 'font-medium'
        };

        const alignClass = alignmentMap[alignment] || '';
        const fontClass = fontMap[fontFamily] || '';
        const weightClass = weightMap[weight] || '';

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
