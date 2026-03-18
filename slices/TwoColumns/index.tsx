"use client";

import { FC, ReactNode, ReactElement } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import Image from "next/image";
import RichText from "@/components/RichText";
import { JSXMapSerializer } from "@prismicio/react";
import MemoizedAnimatedSubs from "@/animations/AnimatedSubs";

export type TwoColumnsProps = SliceComponentProps<Content.TwoColumnsSlice>;

interface ElementProps {
  children?: ReactNode;
  [key: string]: unknown;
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
    const element = children as ReactElement<ElementProps>;
    return extractTextFromChildren(element.props?.children);
  }

  return '';
};

const TwoColumns: FC<TwoColumnsProps> = ({ slice, index, context }) => {
  const mainColor = (context as { mainColor?: string })?.mainColor || "#1e1e1e";
  const textColor = slice.primary.text_color || mainColor;
  const isOneColumn = slice.variation === "oneColumn";
  const sectionId = slice.primary.section_id || `section-${index}`;

  const captionComponents: JSXMapSerializer = {
    heading2: ({ children }: { children: ReactNode }) => (
      <MemoizedAnimatedSubs
        phrase={extractTextFromChildren(children)}
        as="p"
        className="font-poppins text-[20px] tracking-wide mt-4 mb-1"
        style={{ color: textColor }}
        direction="left"
        once={true}
      />
    ),
    heading3: ({ children }: { children: ReactNode }) => (
      <MemoizedAnimatedSubs
        phrase={extractTextFromChildren(children)}
        as="p"
        className="font-poppins text-[16px] tracking-wide mt-4 mb-1"
        style={{ color: textColor }}
        direction="left"
        once={true}
      />
    ),
    heading4: ({ children }: { children: ReactNode }) => (
      <MemoizedAnimatedSubs
        phrase={extractTextFromChildren(children)}
        as="p"
        className="font-poppins text-[14px] tracking-wide mt-4 mb-1"
        style={{ color: textColor }}
        direction="left"
        once={true}
      />
    ),
    paragraph: ({ children }: { children: ReactNode }) => (
      <MemoizedAnimatedSubs
        phrase={extractTextFromChildren(children)}
        as="p"
        className="font-poppins text-[12px] tracking-wide"
        style={{ color: textColor }}
        direction="left"
        once={true}
      />
    ),
    image: ({ node }: { node: { url: string; alt?: string | null; dimensions?: { width: number; height: number } } }) => (
      <div className={`relative w-full overflow-hidden ${isOneColumn ? "aspect-[16/9]" : "aspect-[4/5]"}`}>
        <Image
          src={node.url}
          alt={node.alt || ""}
          fill
          className="object-cover"
          sizes={isOneColumn ? "(max-width: 1024px) 100vw, 1550px" : "(max-width: 1024px) 100vw, 775px"}
        />
      </div>
    ),
  };

  if (isOneColumn) {
    const hasContent = "content" in slice.primary && slice.primary.content && (slice.primary.content as unknown[]).length > 0;

    return (
      <section
        id={sectionId}
        data-slice-type={slice.slice_type}
        data-slice-variation={slice.variation}
        data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
        data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
        className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16"
      >
        <div className="max-w-[1100px] mx-auto">
          {hasContent && (
            <div className="w-full">
              <RichText
                field={(slice.primary as { content: Content.TwoColumnsSliceOneColumnPrimary["content"] }).content}
                config={{
                  textColor: textColor,
                  direction: "left",
                  textAlign: "left",
                  animated: false,
                  maxWidth: "100%",
                }}
                customComponents={captionComponents}
              />
            </div>
          )}
        </div>
      </section>
    );
  }

  const hasLeftContent = slice.primary.left_content && slice.primary.left_content.length > 0;
  const hasRightContent = slice.primary.right_content && slice.primary.right_content.length > 0;
  const reverseOrder = slice.primary.reverse_order || false;

  const leftOffset = reverseOrder ? "lg:mt-32" : "";
  const rightOffset = reverseOrder ? "" : "lg:mt-32";

  return (
    <section
      id={sectionId}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="max-w-[1100px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {hasLeftContent && (
            <div className={`flex flex-col ${leftOffset}`}>
              <RichText
                field={slice.primary.left_content}
                config={{
                  textColor: textColor,
                  direction: "left",
                  textAlign: "left",
                  animated: false,
                  maxWidth: "100%",
                }}
                customComponents={captionComponents}
              />
            </div>
          )}
          {hasRightContent && (
            <div className={`flex flex-col ${rightOffset}`}>
              <RichText
                field={slice.primary.right_content}
                config={{
                  textColor: textColor,
                  direction: "left",
                  textAlign: "left",
                  animated: false,
                  maxWidth: "100%",
                }}
                customComponents={captionComponents}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default TwoColumns;
