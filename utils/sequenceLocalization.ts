import type { SimpleLocale } from '@/i18n';

interface SequenceStrings {
  swipe: string;
  scroll: string;
  loading: string;
  prevCaption: string;
  nextCaption: string;
}

const SEQUENCE_STRINGS: Record<SimpleLocale, SequenceStrings> = {
  en: {
    swipe: 'Swipe',
    scroll: 'Scroll',
    loading: 'Loading',
    prevCaption: 'Previous text',
    nextCaption: 'Next text',
  },
  es: {
    swipe: 'Desliza',
    scroll: 'Desplaza',
    loading: 'Cargando',
    prevCaption: 'Texto anterior',
    nextCaption: 'Texto siguiente',
  },
};

export function getSequenceStrings(locale: SimpleLocale): SequenceStrings {
  return SEQUENCE_STRINGS[locale] || SEQUENCE_STRINGS.en;
}
