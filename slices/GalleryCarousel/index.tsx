'use client';

import { FC, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Content, ImageField } from "@prismicio/client";
import { SliceComponentProps } from "@prismicio/react";
import { PrismicNextImage } from "@prismicio/next";
import Marquee from "react-fast-marquee";
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from "framer-motion";
import { useScrollLock } from "@/hooks/useScrollLock";

export type GalleryCarouselProps = SliceComponentProps<Content.GalleryCarouselSlice>;

interface ImageItem {
  image: ImageField;
}

interface ParsedCopyright {
  takenBy: string | null;
  location: string | null;
  date: string | null;
}

// Parse copyright string like "Taken By: Name\nLocation: Place\nDate: 25th March, 1976"
const parseCopyright = (copyright: string | null | undefined): ParsedCopyright => {
  if (!copyright) {
    return { takenBy: null, location: null, date: null };
  }

  const lines = copyright.split('\n');
  let takenBy: string | null = null;
  let location: string | null = null;
  let date: string | null = null;

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (trimmedLine.toLowerCase().startsWith('taken by:')) {
      takenBy = trimmedLine.substring('taken by:'.length).trim();
    } else if (trimmedLine.toLowerCase().startsWith('location:')) {
      location = trimmedLine.substring('location:'.length).trim();
    } else if (trimmedLine.toLowerCase().startsWith('date:')) {
      date = trimmedLine.substring('date:'.length).trim();
    }
  }

  return { takenBy, location, date };
};

// Extract year from date string like "25th March, 1976"
const extractYear = (dateString: string | null): string | null => {
  if (!dateString) return null;
  const yearMatch = dateString.match(/\b(19|20)\d{2}\b/);
  return yearMatch ? yearMatch[0] : null;
};

interface ModalProps {
  images: ImageItem[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
  clickedElement: HTMLElement | null;
  isOpen: boolean;
}

const ImageModal: FC<ModalProps> = ({ images, currentIndex, onClose, onNavigate, clickedElement, isOpen }) => {
  const [isAnimating, setIsAnimating] = useState(false);
  const isPortalReady = typeof document !== 'undefined';

  const currentImage = images[currentIndex];
  const copyright = parseCopyright(currentImage.image?.copyright);
  const year = extractYear(copyright.date);

  // Use the scroll lock hook
  useScrollLock(isOpen);

  // Compute image position from clicked element
  const imagePosition = useMemo(() => {
    if (!isOpen || !clickedElement) return null;
    const rect = clickedElement.getBoundingClientRect();
    return {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height
    };
  }, [clickedElement, isOpen]);

  const handlePrevious = useCallback(() => {
    if (isAnimating) return;
    setIsAnimating(true);
    const newIndex = currentIndex > 0 ? currentIndex - 1 : images.length - 1;
    setTimeout(() => {
      onNavigate(newIndex);
      setIsAnimating(false);
    }, 200);
  }, [isAnimating, currentIndex, images.length, onNavigate]);

  const handleNext = useCallback(() => {
    if (isAnimating) return;
    setIsAnimating(true);
    const newIndex = currentIndex < images.length - 1 ? currentIndex + 1 : 0;
    setTimeout(() => {
      onNavigate(newIndex);
      setIsAnimating(false);
    }, 200);
  }, [isAnimating, currentIndex, images.length, onNavigate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrevious();
      if (e.key === 'ArrowRight') handleNext();
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, isOpen, onClose, handleNext, handlePrevious]);

  if (!isPortalReady || !imagePosition) return null;

  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;
  const maxHeight = viewportHeight * 0.85;

  const naturalAspectRatio = currentImage.image?.dimensions
    ? currentImage.image.dimensions.width / currentImage.image.dimensions.height
    : imagePosition.width / imagePosition.height;

  let finalHeight = maxHeight;
  let finalWidth = finalHeight * naturalAspectRatio;

  const maxWidth = viewportWidth * 0.65;
  if (finalWidth > maxWidth) {
    finalWidth = maxWidth;
    finalHeight = finalWidth / naturalAspectRatio;
  }

  const finalX = 50;
  const finalY = (viewportHeight - finalHeight) / 2;

  const hasCopyright = copyright.takenBy || copyright.location || copyright.date;

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div className="fixed inset-0 z-[9999]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="absolute inset-0 bg-black cursor-pointer" initial={{ opacity: 0 }} animate={{ opacity: 0.95 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onClick={onClose} />

          <motion.div
            className="absolute overflow-hidden"
            initial={{
              x: imagePosition.x,
              y: imagePosition.y,
              width: imagePosition.width,
              height: imagePosition.height,
            }}
            animate={{
              x: finalX,
              y: finalY,
              width: finalWidth,
              height: finalHeight,
            }}
            exit={{
              x: imagePosition.x,
              y: imagePosition.y,
              width: imagePosition.width,
              height: imagePosition.height,
            }}
            transition={{
              type: "spring",
              damping: 30,
              stiffness: 200,
            }}
            style={{ zIndex: 10001 }}
          >
            <AnimatePresence mode="wait">
              <motion.div key={currentIndex} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <PrismicNextImage field={currentImage.image} className="w-full h-full object-contain" priority fallbackAlt="" />
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.2 }}>
            <button onClick={onClose} className="absolute top-6 right-6 z-[10002] text-white/60 hover:text-white transition-colors" aria-label="Close">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>

            <div className="absolute top-0 left-0 right-0 z-[100] flex justify-between items-center p-6 pointer-events-none">
              <div className="text-white/60 text-xs font-light">
                Gallery Carousel
              </div>
              <div className="text-white/60 text-xs font-light">
                {year || new Date().getFullYear()}
              </div>
            </div>

            <div className="absolute right-0 top-0 h-full w-80 bg-black/50 backdrop-blur-sm p-8 flex flex-col justify-center border-l border-white/10 z-[100]">
              <div className="text-white space-y-6">
                {hasCopyright ? (
                  <>
                    {copyright.takenBy && (
                      <div>
                        <p className="text-xs text-white/40 uppercase tracking-widest mb-2">Photographer</p>
                        <p className="text-sm font-light">{copyright.takenBy}</p>
                      </div>
                    )}
                    {copyright.location && (
                      <div>
                        <p className="text-xs text-white/40 uppercase tracking-widest mb-2">Location</p>
                        <p className="text-sm font-light">{copyright.location}</p>
                      </div>
                    )}
                    {copyright.date && (
                      <div>
                        <p className="text-xs text-white/40 uppercase tracking-widest mb-2">Date</p>
                        <p className="text-sm font-light">{copyright.date}</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div>
                    <p className="text-xs text-white/40 uppercase tracking-widest mb-2">Copyright</p>
                    <p className="text-sm font-light text-white/60">No copyright information</p>
                  </div>
                )}

                <div className="mt-12 pt-6 border-t border-white/10">
                  <p className="text-xs text-white/30">
                    {currentIndex + 1} of {images.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="absolute bottom-0 left-0 right-0 z-[100] flex justify-center items-center gap-8 p-6">
              <button onClick={handlePrevious} disabled={isAnimating} className="flex items-center gap-2 text-white/60 hover:text-white transition-colors cursor-pointer disabled:opacity-50">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-xs">Previous</span>
              </button>

              <div className="w-px h-4 bg-white/20" />

              <button onClick={handleNext} disabled={isAnimating} className="flex items-center gap-2 text-white/60 hover:text-white transition-colors cursor-pointer disabled:opacity-50">
                <span className="text-xs">Next</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

const GalleryCarousel: FC<GalleryCarouselProps> = ({ slice }) => {
  const [isPaused, setIsPaused] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [clickedElement, setClickedElement] = useState<HTMLElement | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handlePauseToggle = () => {
    setIsPaused(!isPaused);
  };

  const handleImageClick = (index: number, element: HTMLDivElement) => {
    setClickedElement(element);
    setSelectedImageIndex(index);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setTimeout(() => {
      setSelectedImageIndex(null);
      setClickedElement(null);
    }, 500);
  };

  const handleNavigate = (index: number) => {
    setSelectedImageIndex(index);
    if (imageRefs.current[index]) {
      setClickedElement(imageRefs.current[index]);
    }
  };

  if (!slice.primary?.images || slice.primary.images.length === 0) {
    return null;
  }

  const typedImages = slice.primary.images as ImageItem[];

  return (
    <>
      <section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} className="relative w-full bg-transparent">
        <div className="relative overflow-hidden">
          <Marquee speed={50} gradient={false} pauseOnHover={true} play={!isPaused} className="overflow-hidden">
            {typedImages.map((item, index) => (
              <div key={index} ref={(el) => { imageRefs.current[index] = el; }} className="relative h-[75vh] cursor-pointer group" onClick={() => handleImageClick(index, imageRefs.current[index]!)}>
                <PrismicNextImage field={item.image} className="h-full w-auto object-cover" priority={index < 3} fallbackAlt="" />

                <button
                  className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-all duration-300"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleImageClick(index, imageRefs.current[index]!);
                  }}
                  aria-label="View fullscreen"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            ))}
          </Marquee>
        </div>

        <div className="flex justify-end p-6">
          <button
            onClick={handlePauseToggle}
            className="bg-black/60 hover:bg-black/20 backdrop-blur-sm border border-black/20 text-white p-3 rounded-full transition-all duration-300" aria-label={isPaused ? "Play" : "Pause"}>
            {isPaused ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M8 5v14l11-7z" fill="currentColor" />
              </svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="6" y="5" width="4" height="14" fill="currentColor" />
                <rect x="14" y="5" width="4" height="14" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>
      </section>

      {selectedImageIndex !== null && clickedElement && (
        <ImageModal images={typedImages} currentIndex={selectedImageIndex} onClose={handleCloseModal} onNavigate={handleNavigate} clickedElement={clickedElement} isOpen={isModalOpen} />
      )}
    </>
  );
};

export default GalleryCarousel;
