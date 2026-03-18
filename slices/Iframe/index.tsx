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
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
      className="w-full py-8 sm:py-12 md:py-16 px-5 sm:px-8 md:px-12 lg:px-16"
    >
      <div className="max-w-[1100px] mx-auto">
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
