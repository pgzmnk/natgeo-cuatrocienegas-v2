"use client";

import { FC } from "react";
import * as prismic from "@prismicio/client";
import { isFilled } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import RichText from "@/components/RichText";
import MediaRenderer from "@/components/MediaRenderer";

type TextImagePrimary = {
  description: prismic.RichTextField;
  image: prismic.LinkToMediaField<prismic.FieldState, "Image" | "Video">;
  section_id?: prismic.KeyTextField;
  nav_title?: prismic.KeyTextField;
  nav_icon?: prismic.ImageField;
};

type TextImageSlice = prismic.SharedSlice<"text_image"> & {
  primary: TextImagePrimary;
};

export type TextImageProps = SliceComponentProps<TextImageSlice>;

const TextImage: FC<TextImageProps> = ({ slice, index }) => {
  const primary = slice.primary as TextImagePrimary;
  const hasDescription = isFilled.richText(primary.description);
  const hasImage = isFilled.linkToMedia(primary.image);
  const sectionId = primary.section_id || `section-${index}`;

  if (!hasImage) {
    return (
      <section
        id={sectionId}
        data-slice-type={slice.slice_type}
        data-slice-variation={slice.variation}
        className="w-full h-screen flex items-center justify-center bg-gray-100"
      >
        <div className="text-center text-gray-600">
          <p className="text-lg">Image is required</p>
          <p className="text-sm mt-2">Please add an image</p>
        </div>
      </section>
    );
  }

  return (
    <section
      id={sectionId}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      data-nav-title={primary.nav_title || undefined}
      data-nav-icon={primary.nav_icon?.url ?? undefined}
      className="w-full h-screen bg-black overflow-hidden"
    >
      {/* Desktop: 50/50 split layout */}
      <div className="hidden md:flex h-full w-full">
        {/* Left: Text column */}
        <div className="w-1/2 bg-black flex flex-col justify-start pt-16 md:pt-20 lg:pt-24" style={{ paddingLeft: 'clamp(3rem, 6vw, 5rem)', paddingRight: 'clamp(3rem, 6vw, 5rem)' }}>
          {hasDescription && (
            <div className="max-w-lg">
              <RichText
                field={primary.description}
                config={{
                  animated: false,
                  textColor: '#ffffff',
                  headingFont: 'bamba',
                  bodyFont: 'averia',
                }}
              />
            </div>
          )}
        </div>

        {/* Right: Image column */}
        <div className="w-1/2 relative overflow-hidden">
          <MediaRenderer
            mediaSource={primary.image}
            mediaVariant="media"
            className="w-full h-full object-cover"
            containerClassName="w-full h-full"
            priority={false}
          />
        </div>
      </div>

      {/* Mobile: Full-bleed image with text overlay */}
      <div className="md:hidden relative w-full h-full">
        {/* Full-bleed background image */}
        <MediaRenderer
          mediaSource={primary.image}
          mediaVariant="media"
          className="w-full h-full object-cover"
          containerClassName="absolute inset-0 w-full h-full"
          priority={false}
        />

        {/* Text overlay card */}
        {hasDescription && (
          <div className="absolute inset-0 flex items-start justify-start p-6">
            <div
              className="rounded-[12px] p-6 max-w-sm"
              style={{ backgroundColor: 'rgba(50, 50, 50, 0.7)' }}
            >
              <RichText
                field={primary.description}
                config={{
                  animated: false,
                  textColor: '#ffffff',
                  headingFont: 'bamba',
                  bodyFont: 'averia',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default TextImage;
