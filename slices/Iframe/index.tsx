import { FC } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";

/**
 * Props for `Iframe`.
 */
export type IframeProps = SliceComponentProps<Content.IframeSlice>;

/**
 * Component for "Iframe" Slices.
 */
const Iframe: FC<IframeProps> = ({ slice }) => {
  // Extract the URL from the link field
  const iframeUrl = slice.primary.url?.text || "";

  if (!iframeUrl) {
    return null; // Don't render if no URL is provided
  }

  return (
    <section
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="w-full px-4 sm:px-6 md:px-8 lg:px-12 py-12"
    >
      <div className="max-w-5xl mx-auto">
        <div className="relative w-full" style={{ height: "80vh" }}>
          <iframe
            src={iframeUrl}
            className="w-full h-full border-0 rounded-lg"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            title="Embedded content"
          />
        </div>
      </div>
    </section>
  );
};

export default Iframe;
