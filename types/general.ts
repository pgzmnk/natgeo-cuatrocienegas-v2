import type { LocalizedDocument as BaseLocalizedDocument } from '@/utils/getLocales';
import type { SettingsDocument } from '../../prismicio-types';

// Re-export LocalizedDocument from getLocales utils with strict typing
export type LocalizedDocument = BaseLocalizedDocument;

// Settings type extracted from Prismic
export type Settings = SettingsDocument['data'];

// Supported locales
export type SupportedLocale = 'en' | 'es' | 'fr' | 'it';

// Locale labels type
export type LocaleLabels = Record<SupportedLocale, string>;

// Section mapping type for proper URL construction
export type SectionMap = Record<SupportedLocale, Record<string, string>>;

// Navigation link interface
export interface NavigationLink {
    readonly title: string;
    readonly href: string;
    readonly isNew?: boolean;
}

// Navbar props interface
export interface NavbarProps {
    readonly locales: LocalizedDocument[];
    readonly currentLocale: string;
    readonly settings: Settings;
    readonly isLandingPage?: boolean;
}

// Language switcher props
export interface LanguageSwitcherProps {
    readonly locales: LocalizedDocument[];
    readonly currentLocale: string;
}

// Language switch props (for the simple button component)
export interface LanguageSwitchProps {
    readonly currentLocale: string; // Can be any string, validated inside component
}

// Social media interface for mobile menu
export interface SocialMedia {
    readonly platform: string;
    readonly url: string;
    readonly icon?: string;
}

// Cache entry type for performance optimization
export interface CacheEntry<T = unknown> {
    readonly data: T;
    readonly timestamp: number;
    readonly ttl: number;
}

// Document types for Prismic
export type PrismicDocumentTypes = 'article_post' | 'home_page' | 'page' | 'settings';