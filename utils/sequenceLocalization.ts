import type { SimpleLocale } from '@/i18n';

interface SequenceStrings {
  swipe: string;
  scroll: string;
}

const SEQUENCE_STRINGS: Record<SimpleLocale, SequenceStrings> = {
  en: {
    swipe: 'Swipe',
    scroll: 'Scroll'
  },
  es: {
    swipe: 'Desliza',
    scroll: 'Desplaza'
  }
};

export function getSequenceStrings(locale: SimpleLocale): SequenceStrings {
  return SEQUENCE_STRINGS[locale] || SEQUENCE_STRINGS.en;
}
