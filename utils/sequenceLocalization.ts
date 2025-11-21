import type { SimpleLocale } from '@/i18n';

interface SequenceStrings {
  scrollMore: string;
}

const SEQUENCE_STRINGS: Record<SimpleLocale, SequenceStrings> = {
  en: {
    scrollMore: ''
  },
  es: {
    scrollMore: ''
  }
};

export function getSequenceStrings(locale: SimpleLocale): SequenceStrings {
  return SEQUENCE_STRINGS[locale] || SEQUENCE_STRINGS.en;
}
