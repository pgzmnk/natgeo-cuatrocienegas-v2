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
      className="w-full py-16 px-4 md:px-8 lg:px-12"
      style={{ backgroundColor }}
      aria-label="Article navigation"
    >
      <div className="lg:max-w-[80vw] mx-auto">
        {/* Article Cards */}
        <div className="grid grid-cols-2 gap-8 md:gap-16">
          {/* Previous Article - Left Side */}
          <div>
            {previous && (
              <TransitionLink href={previous.href} className="group block">
                <div className="flex flex-col">
                  <span
                    className="font-poppins text-xs uppercase tracking-widest mb-3 opacity-60"
                    style={{ color: textColor }}
                  >
                    Previous
                  </span>
                  <div className="relative aspect-[16/9] w-full overflow-hidden mb-4">
                    {isFilled.image(previous.image) && (
                      <Image
                        src={previous.image.url}
                        alt={previous.image.alt || ''}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, 40vw"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-300" />
                  </div>
                  <h3
                    className="font-switzer text-lg md:text-xl font-medium leading-tight line-clamp-2 group-hover:opacity-80 transition-opacity"
                    style={{ color: textColor }}
                  >
                    {isFilled.richText(previous.title) ? asText(previous.title) : 'Previous Article'}
                  </h3>
                </div>
              </TransitionLink>
            )}
          </div>

          {/* Next Article - Right Side */}
          <div>
            {next && (
              <TransitionLink href={next.href} className="group block">
                <div className="flex flex-col md:items-end">
                  <span
                    className="font-poppins text-xs uppercase tracking-widest mb-3 opacity-60"
                    style={{ color: textColor }}
                  >
                    Next
                  </span>
                  <div className="relative aspect-[16/9] w-full overflow-hidden mb-4">
                    {isFilled.image(next.image) && (
                      <Image
                        src={next.image.url}
                        alt={next.image.alt || ''}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, 40vw"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-300" />
                  </div>
                  <h3
                    className="font-switzer text-lg md:text-xl font-medium leading-tight line-clamp-2 group-hover:opacity-80 transition-opacity md:text-right"
                    style={{ color: textColor }}
                  >
                    {isFilled.richText(next.title) ? asText(next.title) : 'Next Article'}
                  </h3>
                </div>
              </TransitionLink>
            )}
          </div>
        </div>

        {/* Decorative Border - short vertical + horizontal */}
        <div className="flex justify-center mt-4">
          <div className="relative w-full">
            {/* Short vertical line - 120px, centered */}
            <div
              className="mx-auto absolute left-1/2 -translate-1/2 -top-15 z-50 "
              style={{
                width: '2px',
                height: '120px',
                backgroundColor: textColor,
              }}
            />
            {/* Horizontal line */}
            <div
              className="w-full"
              style={{
                height: '2px',
                backgroundColor: textColor,
              }}
            />
          </div>
        </div>
      </div>
    </nav>
  );
};

export default ArticleNavigation;
