'use client';

import React, { ReactNode, ReactElement, useRef } from 'react';
import { ArticlePostDocumentData } from '@/prismicio-types';
import { PrismicRichText } from '@prismicio/react';
import { asImageSrc, isFilled } from '@prismicio/client';
import Image from 'next/image';
import type { SimpleLocale } from '@/i18n';
import { getArticleHeroStrings } from '@/utils/articleHeroLocalization';
import MemoizedAnimatedSubs from '@/animations/AnimatedSubs';
import { motion, useScroll, useTransform } from 'framer-motion';

// Parallax depth multiplier - adjust this to tune the overall intensity of the parallax effect
const PARALLAX_MULTIPLIER = 1.1;

interface ArticleHeroProps {
    data: ArticlePostDocumentData;
    locale: SimpleLocale;
}

interface ElementProps {
    children?: ReactNode;
    [key: string]: unknown;
}

const extractTextFromChildren = (children: ReactNode): string => {
    if (typeof children === 'string') return children;
    if (typeof children === 'number') return String(children);
    if (Array.isArray(children)) {
        return children.map(child => extractTextFromChildren(child)).join('');
    }
    if (children && typeof children === 'object' && 'props' in children) {
        const element = children as ReactElement<ElementProps>;
        return extractTextFromChildren(element.props?.children);
    }
    return '';
};

const ArticleHero: React.FC<ArticleHeroProps> = ({ data, locale }) => {
    const strings = getArticleHeroStrings(locale);
    const backgroundImageSrc = isFilled.image(data.article_main_image)
        ? asImageSrc(data.article_main_image)
        : null;

    const sectionRef = useRef<HTMLElement>(null);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start start", "end start"]
    });

    // Parallax transforms - coordinated depth gradient
    // Elements at the bottom move more upward, creating depth separation
    const wordsY = useTransform(scrollYProgress, [0, 1], [0, -30 * PARALLAX_MULTIPLIER]);      // Top: minimal motion
    const titleY = useTransform(scrollYProgress, [0, 1], [0, -60 * PARALLAX_MULTIPLIER]);      // Upper-middle: moderate motion
    const creditsY = useTransform(scrollYProgress, [0, 1], [0, -100 * PARALLAX_MULTIPLIER]);   // Lower-middle: more motion
    const subtitleY = useTransform(scrollYProgress, [0, 1], [0, -140 * PARALLAX_MULTIPLIER]);  // Bottom: maximum motion
    const publicationDateY = useTransform(scrollYProgress, [0, 1], [0, -160 * PARALLAX_MULTIPLIER]);  // Below subtitle: even more motion

    // Use article_header_font_color if provided, otherwise default to white
    const headerFontColor = data.article_header_font_color || '#ffffff';

    // Format publication date
    const formatPublicationDate = (dateString: string | null | undefined): string => {
        if (!dateString) return '';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch {
            return dateString;
        }
    };

    return (
        <section ref={sectionRef} className="relative min-h-screen w-full overflow-visible" role="banner" aria-label="Article hero section">
            {backgroundImageSrc && (
                <>
                    <div className="absolute inset-[5px] z-10">
                        <Image src={backgroundImageSrc} alt={data.article_main_image.alt || ''} fill priority className="object-cover object-center" sizes="100vw" quality={90} />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" aria-hidden="true" />
                    </div>
                </>
            )}


            <div className="relative z-20 min-h-screen flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 text-center">
                {/* Words by - positioned above title with same spacing as photograph_by below */}
                {isFilled.keyText(data.words_by) && (
                    <motion.div
                        className="mb-6 sm:mb-8 lg:mb-12 text-center"
                        style={{ color: headerFontColor, y: wordsY }}
                    >
                        <MemoizedAnimatedSubs phrase={strings.wordsBy} as="span" className="font-averia-serif-libre text-base font-normal tracking-wider uppercase block mb-1 sm:mb-2" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={0.2} />
                        <MemoizedAnimatedSubs phrase={data.words_by} as="div" className="font-body text-lg md:text-xl lg:text-2xl font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={0.4} />
                    </motion.div>
                )}
                {isFilled.richText(data.article_title) && (
                    <motion.div className="mb-6 sm:mb-8 lg:mb-12 max-w-7xl w-full" style={{ y: titleY }}>
                        <PrismicRichText
                            field={data.article_title}
                            components={{
                                heading1: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h1" className="font-bamba-bold text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-bold leading-none tracking-[0.4rem] drop-shadow-2xl mb-4" style={{ color: headerFontColor }} direction="center" once={true} />
                                ),
                                heading2: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h2" className="font-bamba-bold text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold leading-none tracking-tight drop-shadow-2xl mb-4" style={{ color: headerFontColor }} direction="center" once={true} />
                                ),
                                heading3: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h3" className="font-bamba-bold text-2xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-semibold leading-tight tracking-tight drop-shadow-2xl mb-4" style={{ color: headerFontColor }} direction="center" once={true} />
                                ),
                                paragraph: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="p" className="font-averia-serif-libre text-xl sm:text-2xl md:text-3xl lg:text-4xl font-light italic leading-relaxed drop-shadow-lg mb-4" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} />
                                ),
                            }}
                        />
                    </motion.div>
                )}

                <motion.div className="space-y-4 sm:space-y-6 lg:space-y-8 mb-16 sm:mb-20 lg:mb-24 max-w-2xl w-full" style={{ y: creditsY }}>


                    {isFilled.keyText(data.as_told_by) && (
                        <div style={{ color: headerFontColor }}>
                            <MemoizedAnimatedSubs phrase={strings.asToldTo} as="span" className="font-averia-serif-libre text-sm font-normal tracking-wider uppercase block mb-1 sm:mb-2" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={0.6} />
                            <MemoizedAnimatedSubs phrase={data.as_told_by} as="div" className="font-body text-md md:text-lg lg:text-xl font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={0.8} />
                        </div>
                    )}

                    {isFilled.keyText(data.photograph_by) && (
                        <div style={{ color: headerFontColor }}>
                            <MemoizedAnimatedSubs phrase={strings.photographBy} as="span" className="font-averia-serif-libre text-base font-normal tracking-wider uppercase block mb-1 sm:mb-2" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={1.0} />
                            <MemoizedAnimatedSubs phrase={data.photograph_by} as="div" className="font-body text-lg md:text-xl lg:text-2xl font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={1.2} />
                        </div>
                    )}
                </motion.div>
            </div>

            {isFilled.keyText(data.bottom_subtitle) && (
                <motion.div className="absolute bottom-14 sm:bottom-22 lg:bottom-30 left-1/2 transform -translate-x-1/2 z-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center" style={{ y: subtitleY }}>
                    <p className="font-averia-serif-libre text-lg uppercase font-normal tracking-wider leading-relaxed drop-shadow-sm transition-all duration-1000 ease-out" style={{ opacity: 0.8, color: headerFontColor, animation: 'fadeInUp 1s ease-out 2s both' }}>
                        {data.bottom_subtitle}
                    </p>
                </motion.div>
            )}

            {data.publication_date && (
                <motion.div className="absolute bottom-8 sm:bottom-14 lg:bottom-20 left-1/2 transform -translate-x-1/2 z-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center" style={{ y: publicationDateY }}>
                    <p className="font-averia-serif-libre text-base uppercase font-normal italic tracking-wider leading-relaxed drop-shadow-sm transition-all duration-1000 ease-out" style={{ opacity: 0.8, color: headerFontColor, animation: 'fadeInUp 1s ease-out 2.2s both' }}>
                        {formatPublicationDate(data.publication_date)}
                    </p>
                </motion.div>
            )}

            <div className="absolute bottom-16 right-12 transform translate-y-8 z-20 backdrop-blur-md rounded-full border shadow-lg cursor-pointer p-2 h-12 w-12 flex items-center justify-center" style={{ backgroundColor: `${headerFontColor}20`, borderColor: `${headerFontColor}30`, color: headerFontColor }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path fill="currentColor" d="M19 4a1 1 0 0 0 0 2h9.59l-9.25 9.25a1 1 0 1 0 1.41 1.41L30 7.41V17a1 1 0 0 0 2 0V4Z" className="clr-i-outline clr-i-outline-path-1" /><path fill="currentColor" d="M4 19a1 1 0 0 1 2 0v9.59l9.25-9.25a1 1 0 1 1 1.41 1.41L7.41 30H17a1 1 0 0 1 0 2H4Z" className="clr-i-outline clr-i-outline-path-2" /><path fill="none" d="M0 0h36v36H0z" /></svg>
            </div>
        </section >
    );
};

export default ArticleHero;