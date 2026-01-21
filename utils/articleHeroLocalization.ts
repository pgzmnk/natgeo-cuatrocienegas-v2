import type { SimpleLocale } from '@/i18n';

interface ArticleHeroStrings {
  wordsBy: string;
  asToldBy: string;
  photographBy: string;
}

const ARTICLE_HERO_STRINGS: Record<SimpleLocale, ArticleHeroStrings> = {
  en: {
    wordsBy: 'Words by',
    asToldBy: 'As told by',
    photographBy: 'Photograph by'
  },
  es: {
    wordsBy: 'Palabras de',
    asToldBy: 'Contado por',
    photographBy: 'Fotografía de'
  }
};

export function getArticleHeroStrings(locale: SimpleLocale): ArticleHeroStrings {
  return ARTICLE_HERO_STRINGS[locale] || ARTICLE_HERO_STRINGS.en;
}