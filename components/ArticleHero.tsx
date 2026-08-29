'use client';

import React, { ReactNode, ReactElement, useRef, useState, useLayoutEffect } from 'react';
import { ArticlePostDocumentData } from '@/prismicio-types';
import { PrismicRichText } from '@prismicio/react';
import { asImageSrc, asText, isFilled } from '@prismicio/client';
import Image from 'next/image';
import type { SimpleLocale } from '@/i18n';
import { getArticleHeroStrings } from '@/utils/articleHeroLocalization';
import MemoizedAnimatedSubs from '@/animations/AnimatedSubs';
import { motion, useScroll, useTransform } from 'motion/react';
import ShareButton from '@/components/ShareButton';
import { cn } from '@/lib/utils';
import { MEDIA_SIZES } from '@/lib/mediaSizing';

// Parallax depth multiplier - adjust this to tune the overall intensity of the parallax effect
const PARALLAX_MULTIPLIER = 1.1;

interface ArticleHeroProps {
    data: ArticlePostDocumentData;
    locale: SimpleLocale;
    containerRef?: React.RefObject<HTMLElement>;
    /** When true, uses a compact stacked layout for mobile drawer (title/subtitle visible without scrolling) */
    compact?: boolean;
    /**
     * Map article drawer: narrow column (~33vw inset on desktop). Tighter type, tracking, and padding
     * so titles stay readable and clear the drawer collapse control.
     */
    narrowColumn?: boolean;
    /** Article slug for share URL (map page: /[lang]/map?article=slug). */
    slug?: string;
    imageSizes?: string;
}

interface ElementProps {
    children?: ReactNode;
    [key: string]: unknown;
}

const extractTextFromChildren = (children: ReactNode): string => {
    if (typeof children === 'string') return children;
    if (typeof children === 'number') return String(children);

    if (Array.isArray(children)) {
        const parts = children
            .map(child => extractTextFromChildren(child))
            .filter(part => part.length > 0);

        if (parts.length === 0) return '';
        if (parts.length === 1) return parts[0];

        let result = '';
        for (let i = 0; i < parts.length; i++) {
            const current = parts[i];
            if (!current) continue;

            const prev = result;
            const prevEndsWithSpace = prev.length > 0 && /\s$/.test(prev);
            const currentStartsWithSpace = /^\s/.test(current);

            if (prev && !prevEndsWithSpace && !currentStartsWithSpace) {
                result += ' ';
            }

            result += current;
        }

        return result;
    }

    if (children && typeof children === 'object' && 'props' in children) {
        const element = children as ReactElement<ElementProps>;
        return extractTextFromChildren(element.props?.children);
    }

    return '';
};

const ArticleHero: React.FC<ArticleHeroProps> = ({ data, locale, containerRef, compact = false, narrowColumn = false, slug, imageSizes }) => {
    const strings = getArticleHeroStrings(locale);
    const backgroundImageSrc = isFilled.image(data.article_main_image)
        ? asImageSrc(data.article_main_image)
        : null;

    const sectionRef = useRef<HTMLElement>(null);
    const drawerHeroOverlayRef = useRef<HTMLDivElement>(null);
    const lastDrawerOverlayClientH = useRef(0);
    const [showCredits, setShowCredits] = useState(true);
    const heroImageSizes = imageSizes ?? (compact ? MEDIA_SIZES.heroDrawer : MEDIA_SIZES.heroPage);

    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start start", "end start"],
        container: containerRef,
    });

    // Parallax transforms - coordinated depth gradient (disabled in compact mode)
    const titleY = useTransform(scrollYProgress, [0, 1], [0, compact ? 0 : -60 * PARALLAX_MULTIPLIER]);
    const creditsY = useTransform(scrollYProgress, [0, 1], [0, compact ? 0 : -100 * PARALLAX_MULTIPLIER]);
    const subtitleY = useTransform(scrollYProgress, [0, 1], [0, compact ? 0 : -140 * PARALLAX_MULTIPLIER]);
    const publicationDateY = useTransform(scrollYProgress, [0, 1], [0, compact ? 0 : -160 * PARALLAX_MULTIPLIER]);

    // Use article_header_font_color if provided, otherwise default to white.
    // In compact mode, text overlays the image at top so use white/light for readability.
    const headerFontColor = compact ? '#ffffff' : (data.article_header_font_color || '#ffffff');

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

    // Map drawer: hide as_told_by / photograph_by when overlay content overflows; restore when pane grows
    useLayoutEffect(() => {
        if (!compact || !narrowColumn) {
            setShowCredits(true);
            return;
        }
        const el = drawerHeroOverlayRef.current;
        if (!el) return;

        setShowCredits(true);
        lastDrawerOverlayClientH.current = 0;

        const update = () => {
            const ch = el.clientHeight;
            const overflow = el.scrollHeight > ch + 2;
            if (overflow) {
                setShowCredits(false);
            } else if (ch > lastDrawerOverlayClientH.current) {
                setShowCredits(true);
            }
            lastDrawerOverlayClientH.current = ch;
        };

        const ro = new ResizeObserver(() => {
            requestAnimationFrame(update);
        });
        ro.observe(el);
        requestAnimationFrame(update);
        return () => {
            ro.disconnect();
        };
    }, [
        compact,
        narrowColumn,
        data.as_told_by,
        data.photograph_by,
        data.bottom_subtitle,
        data.publication_date,
        data.article_title,
    ]);

    // Compact layout for mobile drawer: text in its own container at top of header image
    if (compact) {
        const mapPath = 'map';
        const shareUrl = typeof window !== 'undefined'
            ? `${window.location.origin}/${locale}/${mapPath}?article=${slug}`
            : `/${locale}/${mapPath}?article=${slug}`;
        const shareTitle = asText(data.article_title) || 'Cuatro Ciénegas';

        const titleH1Class = narrowColumn
            ? 'font-bamba-bold text-xl sm:text-2xl md:text-3xl font-bold leading-snug tracking-[0.06rem] sm:tracking-[0.1rem] md:tracking-[0.12rem] drop-shadow-2xl mb-0 break-words hyphens-auto'
            : 'font-bamba-bold text-2xl sm:text-3xl md:text-4xl font-bold leading-tight tracking-[0.2rem] sm:tracking-[0.3rem] drop-shadow-2xl mb-2';
        const titleH2Class = narrowColumn
            ? 'font-bamba-bold text-lg sm:text-xl md:text-2xl font-bold leading-snug tracking-tight drop-shadow-2xl mb-0 break-words hyphens-auto'
            : 'font-bamba-bold text-xl sm:text-2xl md:text-3xl font-bold leading-tight tracking-tight drop-shadow-2xl mb-2';
        const titleH3Class = narrowColumn
            ? 'font-bamba-bold text-base sm:text-lg md:text-xl font-semibold leading-snug tracking-tight drop-shadow-2xl mb-0 break-words hyphens-auto'
            : 'font-bamba-bold text-lg sm:text-xl md:text-2xl font-semibold leading-tight tracking-tight drop-shadow-2xl mb-2';
        const titlePClass = narrowColumn
            ? 'font-averia-serif-libre text-sm sm:text-base md:text-lg font-light italic leading-relaxed drop-shadow-lg mb-0 break-words'
            : 'font-averia-serif-libre text-base sm:text-lg md:text-xl font-light italic leading-relaxed drop-shadow-lg mb-2';

        return (
            <section ref={sectionRef} className="relative w-full min-w-0 overflow-visible" role="banner" aria-label="Article hero section">
                {/* Header image with text overlay at top */}
                <div className="relative w-full min-w-0 aspect-[16/10] min-h-[140px]">
                    {backgroundImageSrc && (
                        <>
                            <Image src={backgroundImageSrc} alt={data.article_main_image.alt || ''} fill priority={false} className="object-cover object-center" sizes={heroImageSizes} quality={90} />
                            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-transparent" aria-hidden="true" />
                        </>
                    )}

                    {/* Share button at bottom-right of header image */}
                    {slug && (
                        <div className="absolute bottom-3 right-3 z-30">
                            <ShareButton
                                url={shareUrl}
                                title={shareTitle}
                                image={backgroundImageSrc ?? undefined}
                                overlay
                            />
                        </div>
                    )}

                    {/* Title and header text in their own container, centered in image */}
                    <div
                        ref={narrowColumn ? drawerHeroOverlayRef : undefined}
                        className={cn(
                            'absolute inset-0 z-20 flex min-w-0 flex-col justify-center items-center text-center',
                            narrowColumn
                                ? 'gap-y-4 px-5 py-6 sm:px-6 sm:py-8 md:pl-12 md:pr-6'
                                : 'gap-y-0 px-5 py-8 sm:px-6 sm:py-10',
                        )}
                    >
                        {isFilled.richText(data.article_title) && (
                            <motion.div
                                className={cn('w-full min-w-0', narrowColumn ? 'max-w-full' : 'mb-3 max-w-7xl sm:mb-4')}
                                style={{ y: titleY }}
                            >
                                <PrismicRichText
                                    field={data.article_title}
                                    components={{
                                        heading1: ({ children }) => (
                                            <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h1" className={titleH1Class} style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} disableLineMask={narrowColumn} />
                                        ),
                                        heading2: ({ children }) => (
                                            <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h2" className={titleH2Class} style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} disableLineMask={narrowColumn} />
                                        ),
                                        heading3: ({ children }) => (
                                            <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h3" className={titleH3Class} style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} disableLineMask={narrowColumn} />
                                        ),
                                        paragraph: ({ children }) => (
                                            <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="p" className={titlePClass} style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} disableLineMask={narrowColumn} />
                                        ),
                                    }}
                                />
                            </motion.div>
                        )}

                        {(!narrowColumn || showCredits) &&
                            (isFilled.keyText(data.as_told_by) || isFilled.keyText(data.photograph_by)) && (
                                <motion.div className="w-full min-w-0 max-w-full space-y-2 sm:space-y-3 max-w-2xl" style={{ y: creditsY }}>
                                    {isFilled.keyText(data.as_told_by) && (
                                        <div style={{ color: headerFontColor }}>
                                            <MemoizedAnimatedSubs phrase={strings.asToldBy} as="span" className="font-averia-serif-libre text-xs font-normal tracking-wider italic mb-0.5" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={0.6} disableLineMask={narrowColumn} />
                                            <MemoizedAnimatedSubs phrase={data.as_told_by} as="div" className="font-body text-sm md:text-base font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={0.8} disableLineMask={narrowColumn} />
                                        </div>
                                    )}
                                    {isFilled.keyText(data.photograph_by) && (
                                        <div style={{ color: headerFontColor }}>
                                            <MemoizedAnimatedSubs phrase={strings.photographBy} as="span" className="font-averia-serif-libre text-xs font-normal tracking-wider italic mb-0.5" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={1.0} disableLineMask={narrowColumn} />
                                            <MemoizedAnimatedSubs phrase={data.photograph_by} as="div" className="font-body text-sm md:text-base font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={1.2} disableLineMask={narrowColumn} />
                                        </div>
                                    )}
                                </motion.div>
                            )}

                        {isFilled.keyText(data.bottom_subtitle) && (
                            <motion.div className="w-full min-w-0 max-w-full max-w-6xl px-2" style={{ y: subtitleY }}>
                                <p className={cn('font-averia-serif-libre uppercase font-normal leading-relaxed drop-shadow-sm break-words', narrowColumn ? 'text-xs sm:text-sm tracking-wide' : 'text-sm sm:text-base tracking-wider')} style={{ opacity: 0.8, color: headerFontColor }}>
                                    {data.bottom_subtitle}
                                </p>
                            </motion.div>
                        )}

                        {data.publication_date && (
                            <motion.div className="w-full min-w-0 max-w-full max-w-6xl px-2" style={{ y: publicationDateY }}>
                                <p className={cn('font-averia-serif-libre uppercase font-normal italic leading-relaxed drop-shadow-sm break-words', narrowColumn ? 'text-[0.65rem] sm:text-xs tracking-wide' : 'text-xs sm:text-sm tracking-wider')} style={{ opacity: 0.8, color: headerFontColor }}>
                                    {formatPublicationDate(data.publication_date)}
                                </p>
                            </motion.div>
                        )}
                    </div>
                </div>
            </section>
        );
    }

    // Full-page hero layout (desktop / article page)
    const mapPath = 'map';
    const shareUrl = typeof window !== 'undefined'
        ? `${window.location.origin}/${locale}/${mapPath}?article=${slug}`
        : `/${locale}/${mapPath}?article=${slug}`;
    const shareTitle = asText(data.article_title) || 'Cuatro Ciénegas';

    return (
        <section ref={sectionRef} className="relative min-h-[100svh] w-full overflow-visible" role="banner" aria-label="Article hero section">
            {backgroundImageSrc && (
                <>
                    <div className="absolute inset-0 z-10">
                        <Image src={backgroundImageSrc} alt={data.article_main_image.alt || ''} fill priority className="object-cover object-center" sizes={heroImageSizes} quality={90} />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" aria-hidden="true" />
                    </div>
                </>
            )}

            {/* Share button at bottom-right of header image */}
            {slug && (
                <div className="absolute bottom-3 right-3 z-30">
                    <ShareButton
                        url={shareUrl}
                        title={shareTitle}
                        image={backgroundImageSrc ?? undefined}
                        overlay
                    />
                </div>
            )}

            <div className="relative z-20 min-h-[100svh] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 text-center">
                {isFilled.richText(data.article_title) && (
                    <motion.div className="mb-6 sm:mb-8 lg:mb-12 max-w-7xl w-full" style={{ y: titleY }}>
                        <PrismicRichText
                            field={data.article_title}
                            components={{
                                heading1: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h1" className="font-bamba-bold text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-bold leading-none tracking-[0.4rem] drop-shadow-2xl mb-4" style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} />
                                ),
                                heading2: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h2" className="font-bamba-bold text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold leading-none tracking-tight drop-shadow-2xl mb-4" style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} />
                                ),
                                heading3: ({ children }) => (
                                    <MemoizedAnimatedSubs phrase={extractTextFromChildren(children)} as="h3" className="font-bamba-bold text-2xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-semibold leading-tight tracking-tight drop-shadow-2xl mb-4" style={{ color: headerFontColor, fontFamily: 'var(--font-bamba-bold)' }} direction="center" once={true} />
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
                            <MemoizedAnimatedSubs phrase={strings.asToldBy} as="span" className="font-averia-serif-libre text-sm font-normal tracking-wider italic  mb-1 sm:mb-2" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={0.6} />
                            <MemoizedAnimatedSubs phrase={data.as_told_by} as="div" className="font-body text-md md:text-lg lg:text-xl font-medium tracking-wide uppercase drop-shadow-md" style={{ opacity: 0.9, color: headerFontColor }} direction="center" once={true} delay={0.8} />
                        </div>
                    )}

                    {isFilled.keyText(data.photograph_by) && (
                        <div style={{ color: headerFontColor }}>
                            <MemoizedAnimatedSubs phrase={strings.photographBy} as="span" className="font-averia-serif-libre text-sm font-normal tracking-wider italic  mb-1 sm:mb-2" style={{ opacity: 0.8, color: headerFontColor }} direction="center" once={true} delay={1.0} />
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
        </section >
    );
};

export default ArticleHero;