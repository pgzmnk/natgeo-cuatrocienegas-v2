import { FC } from "react";
import { Content } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";

export type IframeProps = SliceComponentProps<Content.IframeSlice>;

const Iframe: FC<IframeProps> = ({ slice, index }) => {
  const iframeUrl = slice.primary.url?.text || "";
  const sectionId = slice.primary.section_id || `section-${index}`;

  if (!iframeUrl) return null;

  return (
    <section
      id={sectionId}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="w-full px-4 py-12"
    >
      <div className="xl:max-w-[1550px] mx-auto">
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
