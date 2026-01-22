import type { SimpleLocale } from '@/i18n';

interface ArticleHeroStrings {
  asToldBy: string;
  photographBy: string;
}

const ARTICLE_HERO_STRINGS: Record<SimpleLocale, ArticleHeroStrings> = {
  en: {
    asToldBy: 'As told by',
    photographBy: 'Photos by'
  },
  es: {
    asToldBy: 'Contado por',
    photographBy: 'Fotografía de'
  }
};

export function getArticleHeroStrings(locale: SimpleLocale): ArticleHeroStrings {
  return ARTICLE_HERO_STRINGS[locale] || ARTICLE_HERO_STRINGS.en;
}