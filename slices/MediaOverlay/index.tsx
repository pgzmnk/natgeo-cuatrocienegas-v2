"use client";

import { FC } from "react";
import { Content, isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import MediaRenderer from "@/components/MediaRenderer";
import RichText from "@/components/RichText";

export type MediaOverlayProps = SliceComponentProps<Content.MediaOverlaySlice>;

const OVERLAY_OPACITY: Record<string, string> = {
  none: "",
  light: "bg-black/20",
  medium: "bg-black/40",
  dark: "bg-black/60",
};

const MediaOverlay: FC<MediaOverlayProps> = ({ slice, index }) => {
  const hasMedia = isFilled.linkToMedia(slice.primary.media);
  const hasContent = isFilled.richText(slice.primary.content);
  const textPosition = slice.primary.text_position || "bottom-left";
  const textColor = slice.primary.text_color || "#ffffff";
  const overlayOpacity = slice.primary.overlay_opacity || "medium";
  const sectionId = slice.primary.section_id || `section-${index}`;

  if (!hasMedia) {
    return (
      <section
        id={sectionId}
        data-slice-type={slice.slice_type}
        data-slice-variation={slice.variation}
        data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
        data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
        className="h-screen flex items-center justify-center bg-gray-100"
      >
        <div className="text-center text-gray-600">
          <p className="text-lg">Media content is not available</p>
          <p className="text-sm mt-2">Please add a media file</p>
        </div>
      </section>
    );
  }

  const positionClasses =
    textPosition === "center"
      ? "items-center justify-center text-center"
      : "items-end justify-start pb-12 sm:pb-16 md:pb-20 lg:pb-24";

  const textAlign = textPosition === "center" ? "center" : "left";

  return (
    <section
      id={sectionId}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={(slice.primary as Record<string, unknown>).nav_title as string | undefined}
      data-nav-icon={((slice.primary as Record<string, unknown>).nav_icon as { url?: string } | undefined)?.url ?? undefined}
      className="relative w-full min-h-[60vh] sm:min-h-[50vh] md:min-h-0 md:aspect-video overflow-hidden"
    >
      <MediaRenderer
        mediaSource={slice.primary.media}
        mediaVariant="media"
        className="absolute inset-0 w-full h-full object-cover"
        containerClassName="absolute inset-0 w-full h-full"
        priority={false}
      />

      {overlayOpacity !== "none" && (
        <div
          className={`absolute inset-0 ${OVERLAY_OPACITY[overlayOpacity]} pointer-events-none`}
        />
      )}

      {hasContent && (
        <div
          className={`absolute inset-0 w-full h-full flex ${positionClasses} z-20 px-4 sm:px-6 md:px-8 lg:px-12`}
        >
          <div className="max-w-4xl w-full">
            <RichText
              field={slice.primary.content}
              config={{
                textColor: textColor,
                textAlign: textAlign,
                animated: false,
                maxWidth: "100%",
                headingFont: "switzer",
                bodyFont: "inter",
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
};

export default MediaOverlay;
