import { FC } from "react";
import { Content, asText, RichTextField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { getTextSizeClass, type TextSize } from "@/utils/textSizes";
import { TEXT_ALIGNMENTS, type TextAlignment } from "@/config/typography";

/**
 * Props for `ArticleHeaderBlock`.
 */
export type ArticleHeaderBlockProps =
  SliceComponentProps<Content.ArticleHeaderBlockSlice>;

/**
 * Component for "ArticleHeaderBlock" Slices.
 */
const ArticleHeaderBlock: FC<ArticleHeaderBlockProps> = ({ slice, context }) => {
  const { headers } = slice.primary;
  const mainColor = (context as { mainColor?: string })?.mainColor || '#000000';

  if (!headers || headers.length === 0) {
    return null;
  }

  return (
    <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="w-full py-8 md:py-12 lg:py-[15vh] h-fit">
      <div className="mx-auto px-4 lg:px-12 xl:px-16">
        {headers.map((headerItem, index) => {
          const headerText = typeof headerItem.header === 'string'
            ? headerItem.header
            : (headerItem.header && typeof headerItem.header === 'object' && 'length' in headerItem.header)
              ? asText(headerItem.header as RichTextField)
              : String(headerItem.header || '');

          if (!headerText) return null;

          const alignment = (headerItem.alignment?.toLowerCase() || 'center') as TextAlignment;
          const alignmentClass = TEXT_ALIGNMENTS[alignment];
          const textColor = headerItem.text_color || mainColor;
          const fontFamily = headerItem.font_family || 'font-inter';
          const textSize = headerItem.text_size || '5xl';

          const textSizeClass = getTextSizeClass(textSize as TextSize);

          return (
            <div key={index} className="first:mb-[5vh] w-full">
              <h2 className={`${fontFamily} ${textSizeClass} ${alignmentClass} tracking-tight font-[600]`} style={{ color: textColor }}>
                {headerText}
              </h2>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ArticleHeaderBlock;
