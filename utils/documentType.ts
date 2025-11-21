import { SimpleLocale } from '@/i18n';

export enum PrismicDocumentType {
  HOME = "home_page",
  ARTICLE_POST = "article_post",
  PAGE = "page",
  SETTINGS = "settings",
  MAP = "map",
  MAP2 = "map2"
}

export interface DocumentTypeResult {
  docType: PrismicDocumentType;
  uid: string;
}

interface LocalizedSections {
  [locale: string]: {
    [englishSection: string]: string;
  };
}

// Mapping of English sections to localized equivalents
export const LOCALIZED_SECTIONS: LocalizedSections = {
  es: {
    'articles': 'articulos',
  },
  en: {
    'articles': 'articles',
  }
};

// Reverse mapping for finding English section from localized ones
const REVERSE_SECTION_MAP: { [key: string]: string } = {};
Object.entries(LOCALIZED_SECTIONS).forEach(([, sections]) => {
  Object.entries(sections).forEach(([english, localized]) => {
    if (localized !== english) {
      REVERSE_SECTION_MAP[localized] = english;
    }
  });
});

/**
 * Finds the English equivalent of a localized section name
 */
function findEnglishSection(section: string): string {
  // If it's already in English or no translation needed
  if (LOCALIZED_SECTIONS.en[section]) {
    return section;
  }

  // Look up in reverse map
  const englishEquivalent = REVERSE_SECTION_MAP[section];
  if (englishEquivalent) {
    return englishEquivalent;
  }

  // Default to the section name if no mapping found
  return section;
}

/**
 * Check if a section name matches the target in any language
 */
function isSectionMatch(section: string, target: string, locale: SimpleLocale): boolean {
  // Direct match
  if (section === target) return true;

  // Check if section is a localized version of target
  const localizedTarget = LOCALIZED_SECTIONS[locale]?.[target];
  if (localizedTarget && section === localizedTarget) return true;

  // Check if section is English version of a localized target
  const englishSection = findEnglishSection(section);
  if (englishSection === target) return true;

  return false;
}

/**
 * Resolves document type and UID based on slug array and locale
 */
export function getDocumentType(slug: string[] | undefined, lang: SimpleLocale): DocumentTypeResult {
  // Handle homepage
  if (!slug || slug.length === 0) {
    return { docType: PrismicDocumentType.HOME, uid: 'home' };
  }

  // Single-level pages (could be landing pages or regular pages)
  if (slug.length === 1) {
    const sectionName = slug[0];
      // Check for map page
      if (sectionName === 'map') {
        return { docType: PrismicDocumentType.MAP, uid: 'map' };
      }
      if (sectionName === 'map2') {
        return { docType: PrismicDocumentType.MAP2, uid: 'map2' };
      }
    // All other single-level pages default to page type
    return { docType: PrismicDocumentType.PAGE, uid: sectionName };
  }

  // Multi-level pages with localized section names
  const [section, uid] = slug;

  // Check for articles
  if (isSectionMatch(section, 'articles', lang)) {
    return { docType: PrismicDocumentType.ARTICLE_POST, uid };
  }

  // Default to page type for other multi-level routes
  return { docType: PrismicDocumentType.PAGE, uid };
}

/**
 * Gets the localized section name for a given English section
 */
export function getLocalizedSection(englishSection: string, locale: SimpleLocale): string {
  return LOCALIZED_SECTIONS[locale]?.[englishSection] || englishSection;
}

/**
 * Creates a localized URL for a document
 */
export function createLocalizedUrl(
  documentType: string,
  uid: string,
  targetLocale: SimpleLocale
): string {
  // Handle home page
  if (documentType === 'home_page' || uid === 'home') {
    return `/${targetLocale}`;
  }

  // Handle article posts
  if (documentType === 'article_post') {
    const section = getLocalizedSection('articles', targetLocale);
    return `/${targetLocale}/${section}/${uid}`;
  }

  // Handle map pages
  if (documentType === 'map') {
    return `/${targetLocale}/${uid}`;
  }

  // Handle single pages
  return `/${targetLocale}/${uid}`;
}