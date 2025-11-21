'use client';

import React, { useEffect, useState } from 'react';
import TransitionLink from '@/animations/TransitionLink';
import { SimpleLocale } from '@/i18n';
import { usePathname } from 'next/navigation';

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
        privacyTitle: 'PRIVACY POLICY & LEGAL',
        termsOfUse: 'Terms of Use',
        privacyPolicy: 'Privacy Policy',
        cookieSettings: 'Cookies Settings',
        termsUrl: 'https://disneytermsofuse.com/spanish-latin-american/',
        privacyUrl: 'https://privacy.thewaltdisneycompany.com/en/privacy-policy/',
        cookiesUrl: 'https://privacy.thewaltdisneycompany.com/en/privacy-controls/online-tracking-and-advertising/',
        copyright1: 'Copyright © 2025 National Geographic Society',
        copyright2: 'Copyright © 2025 National Geographic Partners, LLC. All rights reserved'
    },
    es: {
        ctaButton: 'CONTINUAR EXPLORANDO',
        privacyTitle: 'POLÍTICA DE PRIVACIDAD Y LEGAL',
        termsOfUse: 'Términos de Uso',
        privacyPolicy: 'Política de Privacidad',
        cookieSettings: 'Configuración de Cookies',
        termsUrl: 'https://disneytermsofuse.com/spanish-latin-american/',
        privacyUrl: 'https://privacy.thewaltdisneycompany.com/es-es/politica-de-privacidad/',
        cookiesUrl: 'https://privacy.thewaltdisneycompany.com/en/privacy-controls/online-tracking-and-advertising/',
        copyright1: 'Copyright © 2025 National Geographic Society',
        copyright2: 'Copyright © 2025 National Geographic Partners, LLC. Todos los derechos reservados'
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
    const shouldHideFooter = (
        (pathSegments[0] === 'en' && pathSegments[1] === 'map') ||
        (pathSegments[0] === 'es' && pathSegments[1] === 'mapa')
    );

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
    const headingColor = articleColors.textColor || '#1e3a8a';
    const linkColor = articleColors.textColor || '#1e3a8a';
    const copyrightColor = articleColors.textColor ? `${articleColors.textColor}99` : '#6b7280'; // 60% opacity for article text

    return (
        <footer className="w-full pb-16 pt-[20vh]" style={{ backgroundColor: footerBg }}>
            <div className="container mx-auto px-6 flex flex-col items-center">
                {/* CTA Button - Links to Map */}
                <TransitionLink href={`/${locale}/${locale === 'es' ? 'mapa' : 'map'}`} className="inline-block mb-16">
                    <button className="bg-[#fbbf24] hover:bg-[#f59e0b] text-black font-bold px-8 py-3 rounded-full transition-colors duration-300 flex items-center gap-2 cursor-pointer">
                        <span className="text-sm tracking-wider">{content.ctaButton}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeMiterlimit="10" strokeWidth="1.5" d="m14 16l4-4m0 0l-4-4m4 4H6" /></svg>
                    </button>
                </TransitionLink>

                {/* Privacy & Legal Section */}
                <div className="mb-12 text-center">
                    <h3 className="font-bold text-sm tracking-wider mb-6" style={{ color: headingColor }}>
                        {content.privacyTitle}
                    </h3>
                    <nav className="flex flex-col sm:flex-row gap-4 sm:gap-8 items-center">
                        <a
                            href={content.termsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm hover:underline transition-all"
                            style={{ color: linkColor }}
                        >
                            {content.termsOfUse}
                        </a>
                        <a
                            href={content.privacyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm hover:underline transition-all"
                            style={{ color: linkColor }}
                        >
                            {content.privacyPolicy}
                        </a>
                        <a
                            href={content.cookiesUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm hover:underline transition-all cursor-pointer"
                            style={{ color: linkColor }}
                        >
                            {content.cookieSettings}
                        </a>
                    </nav>
                </div>

                {/* Copyright Text */}
                <div className="text-center text-xs leading-relaxed" style={{ color: copyrightColor }}>
                    <p>{content.copyright1}</p>
                    <p>{content.copyright2}</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;