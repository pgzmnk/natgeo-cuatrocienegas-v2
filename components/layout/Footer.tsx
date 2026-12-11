'use client';

import React, { useEffect, useState } from 'react';
import TransitionLink from '@/animations/TransitionLink';
import { SimpleLocale } from '@/i18n';
import { usePathname } from 'next/navigation';
import { isMapSegment } from '@/lib/mapRoute';

interface FooterProps {
    locale: SimpleLocale;
}

interface ArticleColors {
    backgroundColor: string | null;
    textColor: string | null;
}

const footerContent = {
    en: {
        ctaButton: 'CONTINUE EXPLORING',
        grantAcknowledgment: 'This project was supported by a grant from the National Geographic Society.',
        independentSiteNote: 'cienegas.org is an independent project site and is not operated by National Geographic.'
    },
    es: {
        ctaButton: 'CONTINUAR EXPLORANDO',
        grantAcknowledgment: 'Este proyecto contó con el apoyo de una beca de la National Geographic Society.',
        independentSiteNote: 'cienegas.org es un sitio independiente del proyecto y no es operado por National Geographic.'
    }
};

const Footer: React.FC<FooterProps> = ({ locale }) => {
    const content = footerContent[locale] || footerContent.en;
    const [articleColors, setArticleColors] = useState<ArticleColors>({
        backgroundColor: null,
        textColor: null,
    });

    const pathname = usePathname();
    const pathSegments = (pathname || '').split('/').filter(Boolean);
    const shouldHideFooter = isMapSegment(pathSegments[1]) || pathSegments[1] === 'feedback';

    // Check if we're on an article page and get article colors
    useEffect(() => {
        const mainElement = document.querySelector('main');
        if (mainElement) {
            const bgColor = getComputedStyle(mainElement).getPropertyValue('--article-bg-color').trim();
            const textColor = getComputedStyle(mainElement).getPropertyValue('--article-text-color').trim();

            if (bgColor && textColor) {
                setArticleColors({
                    backgroundColor: bgColor,
                    textColor: textColor,
                });
            } else {
                setArticleColors({
                    backgroundColor: null,
                    textColor: null,
                });
            }
        }
    }, [pathname]);

    if (shouldHideFooter) {
        return null;
    }

    // Use article colors if available, otherwise use default colors
    const footerBg = articleColors.backgroundColor || '#FFFAEC';
    const acknowledgmentColor = articleColors.textColor ? `${articleColors.textColor}99` : '#6b7280'; // 60% opacity for article text

    return (
        <footer className="w-full pb-16 pt-[20vh]" style={{ backgroundColor: footerBg }}>
            <div className="container mx-auto px-6 flex flex-col items-center">
                {/* CTA Button - Links to Map */}
                <TransitionLink href={`/${locale}/map`} className="inline-block mb-16">
                    <button className="bg-[#facc15] hover:bg-[#fbbf24] text-black font-bamba-bold px-10 py-4 rounded-2xl shadow-lg shadow-[rgba(0,0,0,0.25)] hover:shadow-[rgba(0,0,0,0.35)] hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3 cursor-pointer">
                        <span className="text-lg md:text-xl tracking-[0.18em]">{content.ctaButton}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" className="shrink-0">
                            <path
                                fill="none"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeMiterlimit="10"
                                strokeWidth="1.8"
                                d="m14 16l4-4m0 0l-4-4m4 4H6"
                            />
                        </svg>
                    </button>
                </TransitionLink>

                {/* Grant acknowledgment */}
                <div className="text-center text-xs leading-relaxed" style={{ color: acknowledgmentColor }}>
                    <p>{content.grantAcknowledgment}</p>
                    <p>{content.independentSiteNote}</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;