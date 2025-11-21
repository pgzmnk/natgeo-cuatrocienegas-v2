import type { SimpleLocale } from '@/i18n';

interface ArticleHeroStrings {
  wordsBy: string;
  asToldTo: string;
  photographBy: string;
}

const ARTICLE_HERO_STRINGS: Record<SimpleLocale, ArticleHeroStrings> = {
  en: {
    wordsBy: 'Words by',
    asToldTo: 'As told to',
    photographBy: 'Photograph by'
  },
  es: {
    wordsBy: 'Palabras de',
    asToldTo: 'Contado a',
    photographBy: 'Fotografía de'
  }
};

export function getArticleHeroStrings(locale: SimpleLocale): ArticleHeroStrings {
  return ARTICLE_HERO_STRINGS[locale] || ARTICLE_HERO_STRINGS.en;
}