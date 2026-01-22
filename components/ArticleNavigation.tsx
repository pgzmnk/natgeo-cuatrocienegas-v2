'use client';

import { FC } from 'react';
import Image from 'next/image';
import { asText, isFilled } from '@prismicio/client';
import TransitionLink from '@/animations/TransitionLink';
import type { RichTextField, ImageField } from '@prismicio/client';

export interface ArticleNavigationItem {
  uid: string;
  title: RichTextField;
  image: ImageField;
  href: string;
}

interface ArticleNavigationProps {
  previous: ArticleNavigationItem | null;
  next: ArticleNavigationItem | null;
  textColor?: string;
  backgroundColor?: string;
}

const ArticleNavigation: FC<ArticleNavigationProps> = ({
  previous,
  next,
  textColor = '#ffffff',
  backgroundColor = '#000000',
}) => {
  if (!previous && !next) return null;

  return (
    <nav
      className="w-full py-12 px-4"
      style={{ backgroundColor }}
      aria-label="Article navigation"
    >
      <div className="mx-auto xl:max-w-[1550px]">
        <div
          className="w-full border-t mb-8"
          style={{ borderColor: textColor }}
        />
        <h2
          className="font-bamba-bold text-xl md:text-2xl mb-8"
          style={{ color: textColor }}
        >
          Continue exploring
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Previous Article */}
          <div>
            {previous ? (
              <TransitionLink href={previous.href} className="group block">
                <span
                  className="font-poppins text-xs uppercase tracking-widest mb-4 block opacity-50"
                  style={{ color: textColor }}
                >
                  Previous
                </span>
                <div className="relative aspect-[16/9] w-1/2 overflow-hidden mb-6">
                  {isFilled.image(previous.image) && (
                    <Image
                      src={previous.image.url}
                      alt={previous.image.alt || ''}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors duration-500" />
                </div>
                <h3
                  className="font-bamba-bold text-lg md:text-xl lg:text-2xl leading-tight group-hover:opacity-70 transition-opacity duration-300"
                  style={{ color: textColor }}
                >
                  {isFilled.richText(previous.title) ? asText(previous.title) : 'Previous Article'}
                </h3>
              </TransitionLink>
            ) : (
              <div className="opacity-30" style={{ color: textColor }}>
                <span className="font-poppins text-xs uppercase tracking-widest mb-4 block">Previous</span>
                <p className="font-bamba-bold text-lg md:text-xl lg:text-2xl">—</p>
              </div>
            )}
          </div>

          {/* Next Article */}
          <div className="md:text-right">
            {next ? (
              <TransitionLink href={next.href} className="group block">
                <span
                  className="font-poppins text-xs uppercase tracking-widest mb-4 block opacity-50"
                  style={{ color: textColor }}
                >
                  Next
                </span>
                <div className="relative aspect-[16/9] w-1/2 overflow-hidden mb-6 md:ml-auto">
                  {isFilled.image(next.image) && (
                    <Image
                      src={next.image.url}
                      alt={next.image.alt || ''}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors duration-500" />
                </div>
                <h3
                  className="font-bamba-bold text-lg md:text-xl lg:text-2xl leading-tight group-hover:opacity-70 transition-opacity duration-300"
                  style={{ color: textColor }}
                >
                  {isFilled.richText(next.title) ? asText(next.title) : 'Next Article'}
                </h3>
              </TransitionLink>
            ) : (
              <div className="opacity-30" style={{ color: textColor }}>
                <span className="font-poppins text-xs uppercase tracking-widest mb-4 block">Next</span>
                <p className="font-bamba-bold text-lg md:text-xl lg:text-2xl">—</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default ArticleNavigation;
