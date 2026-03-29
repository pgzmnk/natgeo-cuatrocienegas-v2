'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';
import { createClient } from '@/prismicio';
import { getDocumentLocales } from '@/utils/getLocales';
import { getDocumentType } from '@/utils/documentType';
import { getFullLocale, SimpleLocale } from '@/i18n';
import { PressableButton } from '@/components/PressableButton';

interface LanguageSwitchProps {
    currentLocale: string;
}

export default function LanguageSwitch({ currentLocale }: LanguageSwitchProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLanguageSwitch = async (targetLocale: string): Promise<void> => {
        if (isLoading || targetLocale === currentLocale) {
            setIsOpen(false);
            return;
        }

        setIsLoading(true);
        setIsOpen(false);

        try {
            // Parse current URL to get document info
            const pathSegments = pathname.split('/').filter(Boolean);
            const lang = pathSegments[0];
            const slug = pathSegments.slice(1);

            if (slug.length === 0) {
                // Home page - just switch locale
                const newPath = `/${targetLocale}`;
                document.cookie = `NEXT_LOCALE=${targetLocale}; path=/; max-age=31536000; SameSite=Lax`;
                // Use startTransition for smoother updates
                router.replace(newPath);
                return;
            }

            // Get document type and UID from current URL
            const fullLocale = getFullLocale(lang);
            const { docType, uid } = getDocumentType(slug, lang as SimpleLocale);

            // Fetch current document to get alternate languages
            const client = createClient();
            const currentDoc = await client.getByUID(docType as 'article_post' | 'home_page' | 'page', uid, { lang: fullLocale });

            // Get localized documents
            const locales = await getDocumentLocales(currentDoc);

            // Find target locale document
            const targetLocaleDoc = locales.find(locale => locale.locale === targetLocale);

            if (targetLocaleDoc) {
                // Construct proper URL with simple locale instead of using Prismic URL directly
                const sectionMap: Record<string, Record<string, string>> = {
                    en: {
                        'article_post': 'articles',
                        'project_post': 'work',
                        'news_post': 'news',
                        'service_post': 'services',
                        'career_post': 'careers',
                        'plan_post': 'plans',
                        'client_post': 'clients',
                    },
                    es: {
                        'article_post': 'articulos',
                        'project_post': 'proyectos',
                        'news_post': 'noticias',
                        'service_post': 'servicios',
                        'career_post': 'carreras',
                        'plan_post': 'planes',
                        'client_post': 'clientes',
                    }
                };

                const section = sectionMap[targetLocale]?.[targetLocaleDoc.type];
                const properUrl = section ? `/${targetLocale}/${section}/${targetLocaleDoc.uid}` : `/${targetLocale}/${targetLocaleDoc.uid}`;

                document.cookie = `NEXT_LOCALE=${targetLocale}; path=/; max-age=31536000; SameSite=Lax`;
                // Use replace instead of push for smoother transition without adding history
                router.replace(properUrl);
            } else {
                console.warn('No translation found for current document, redirecting to home page');
                // No translation exists - redirect to home page in target language
                const homePath = `/${targetLocale}`;
                document.cookie = `NEXT_LOCALE=${targetLocale}; path=/; max-age=31536000; SameSite=Lax`;
                router.replace(homePath);
            }
        } catch (error) {
            console.error('Language switch failed:', error);
            // Fallback - redirect to home page in target language
            const homePath = `/${targetLocale}`;
            document.cookie = `NEXT_LOCALE=${targetLocale}; path=/; max-age=31536000; SameSite=Lax`;
            router.replace(homePath);
        } finally {
            setIsLoading(false);
        }
    };

    const currentLanguageLabel = currentLocale === 'es' ? 'ES' : 'EN';

    const languages = [
        { code: 'en', label: 'EN', fullName: 'English' },
        { code: 'es', label: 'ES', fullName: 'Español' }
    ];

    return (
        <div className="relative" ref={dropdownRef}>
            <div className="rounded-xl">
                <PressableButton
                    className="font-poppins flex items-center justify-center gap-1.5 px-3 h-12 rounded-xl font-bold text-sm tracking-wide border border-[var(--color-pink)] bg-black text-[var(--color-pink)] shadow-[0_8px_24px_rgba(0,0,0,0.28)] hover:bg-[#121212] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-pink)]/90 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    aria-label="Select language"
                    title="Select language"
                    disabled={isLoading}
                    onPress={() => {
                        if (isLoading) return;
                        setIsOpen(!isOpen);
                    }}
                >
                    {isLoading ? (
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    ) : (
                        <>
                            {currentLanguageLabel}
                            <svg
                                className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                            </svg>
                        </>
                    )}
                </PressableButton>
            </div>

            {/* Dropdown Menu */}
            {isOpen && !isLoading && (
                <div className="absolute top-full mt-2 right-0 bg-white/20 backdrop-blur-md rounded-xl border border-[var(--color-pink)] shadow-lg shadow-white/10 overflow-hidden min-w-[120px] z-50">
                    {languages.map((lang) => (
                        <button
                            key={lang.code}
                            onClick={() => handleLanguageSwitch(lang.code)}
                            className={`font-poppins w-full px-4 py-3 text-left text-[var(--color-pink)] hover:bg-white/20 transition-colors duration-200 font-bold text-sm tracking-wider flex items-center justify-between ${currentLocale === lang.code ? 'bg-white/10' : ''
                                }`}
                            type="button"
                        >

                            <span className="opacity-70">{lang.label}</span>
                            <span className="ml-2">{lang.fullName}</span>
                            {/* {currentLocale === lang.code && (
                                <svg className="w-4 h-4 ml-2" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                            )} */}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}