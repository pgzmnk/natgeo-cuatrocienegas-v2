export const FONT_FAMILIES = {
  switzer: 'font-switzer',
  bamba: 'font-bamba-bold',
  averia: 'font-averia-serif-libre',
  inter: 'font-inter',
  poppins: 'font-poppins',
  boska: 'font-boska'
} as const;

export const FONT_WEIGHTS = {
  light: 'font-light',
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
  extrabold: 'font-extrabold'
} as const;

export const TEXT_ALIGNMENTS = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right'
} as const;

export const TYPOGRAPHY_SIZES = {
  h1: 'clamp(2rem, 4vw + 0.5rem, 3.5rem)',
  h2: 'clamp(1.75rem, 3vw + 0.5rem, 2.75rem)',
  h3: 'clamp(1.5rem, 2.5vw + 0.4rem, 2.25rem)',
  h4: 'clamp(1.25rem, 2vw + 0.3rem, 1.75rem)',
  h5: 'clamp(1.125rem, 1.5vw + 0.25rem, 1.375rem)',
  h6: 'clamp(1rem, 1.25vw + 0.2rem, 1.125rem)',
  body: 'clamp(0.9375rem, 1vw + 0.2rem, 1.0625rem)',
  small: 'clamp(0.8125rem, 0.8vw + 0.15rem, 0.9375rem)'
} as const;

// Larger display sizes for cinematic slices (Sequence, BlockSequence)
export const TYPOGRAPHY_SIZES_DISPLAY = {
  h1: 'clamp(3rem, 8vw + 1rem, 7rem)',
  h2: 'clamp(2.5rem, 6vw + 0.8rem, 5.5rem)',
  h3: 'clamp(2rem, 5vw + 0.6rem, 4rem)',
  h4: 'clamp(1.75rem, 4vw + 0.5rem, 3rem)',
  h5: 'clamp(1.5rem, 3vw + 0.4rem, 2.5rem)',
  h6: 'clamp(1.25rem, 2.5vw + 0.3rem, 2rem)',
  body: 'clamp(1.125rem, 2vw + 0.3rem, 1.75rem)',
  small: 'clamp(1rem, 1.5vw + 0.25rem, 1.375rem)'
} as const;

export const TYPOGRAPHY_PRESETS = {
  article: {
    headingFont: FONT_FAMILIES.switzer,
    bodyFont: FONT_FAMILIES.inter,
    color: '#1e1e1e',
    maxWidth: '65ch'
  },
  hero: {
    headingFont: FONT_FAMILIES.bamba,
    bodyFont: FONT_FAMILIES.averia,
    color: '#ffffff',
    maxWidth: '100%'
  },
  card: {
    headingFont: FONT_FAMILIES.switzer,
    bodyFont: FONT_FAMILIES.inter,
    color: '#1e1e1e',
    maxWidth: '100%'
  }
} as const;
export type FontFamily = keyof typeof FONT_FAMILIES;
export type FontWeight = keyof typeof FONT_WEIGHTS;
export type TextAlignment = keyof typeof TEXT_ALIGNMENTS;
export type TypographySize = keyof typeof TYPOGRAPHY_SIZES;
export type TypographyPreset = keyof typeof TYPOGRAPHY_PRESETS;
