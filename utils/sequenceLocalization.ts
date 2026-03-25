import type { SimpleLocale } from '@/i18n';

interface SequenceStrings {
  swipe: string;
  scroll: string;
  loading: string;
}

const SEQUENCE_STRINGS: Record<SimpleLocale, SequenceStrings> = {
  en: {
    swipe: 'Swipe',
    scroll: 'Scroll',
    loading: 'Loading',
  },
  es: {
    swipe: 'Desliza',
    scroll: 'Desplaza',
    loading: 'Cargando',
  },
};

export function getSequenceStrings(locale: SimpleLocale): SequenceStrings {
  return SEQUENCE_STRINGS[locale] || SEQUENCE_STRINGS.en;
}
