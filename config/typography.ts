/**
 * Centralized Typography Configuration
 * All font families, sizes, and responsive breakpoints in one place
 */

export const FONT_FAMILIES = {
  switzer: 'font-switzer',
  bamba: 'font-bamba-bold',
  averia: 'font-averia-serif-libre',
  inter: 'font-inter'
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

// Responsive typography sizes using clamp() for smooth scaling
export const TYPOGRAPHY_SIZES = {
  h1: {
    className: 'text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl 2xl:text-9xl',
    style: 'clamp(2.5rem, 5vw + 1rem, 5.625rem)' // 40px to 90px
  },
  h2: {
    className: 'text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl',
    style: 'clamp(2rem, 4vw + 0.8rem, 4.5rem)' // 32px to 72px
  },
  h3: {
    className: 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl xl:text-6xl',
    style: 'clamp(1.75rem, 3.5vw + 0.6rem, 3.5rem)' // 28px to 56px
  },
  h4: {
    className: 'text-xl sm:text-2xl md:text-3xl lg:text-4xl',
    style: 'clamp(1.5rem, 3vw + 0.4rem, 2.5rem)' // 24px to 40px
  },
  h5: {
    className: 'text-lg sm:text-xl md:text-2xl lg:text-3xl',
    style: 'clamp(1.25rem, 2.5vw + 0.3rem, 2rem)' // 20px to 32px
  },
  h6: {
    className: 'text-base sm:text-lg md:text-xl lg:text-2xl',
    style: 'clamp(1.125rem, 2vw + 0.25rem, 1.5rem)' // 18px to 24px
  },
  body: {
    className: 'text-base sm:text-lg',
    style: 'clamp(1rem, 1.5vw + 0.25rem, 1.125rem)' // 16px to 18px
  },
  small: {
    className: 'text-sm sm:text-base',
    style: 'clamp(0.875rem, 1vw + 0.25rem, 1rem)' // 14px to 16px
  }
} as const;

// Default configurations for different contexts
export const TYPOGRAPHY_PRESETS = {
  article: {
    headingFont: FONT_FAMILIES.switzer,
    bodyFont: FONT_FAMILIES.inter,
    color: '#1e1e1e',
    maxWidth: '65ch' // Optimal reading width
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

// Type exports
export type FontFamily = keyof typeof FONT_FAMILIES;
export type FontWeight = keyof typeof FONT_WEIGHTS;
export type TextAlignment = keyof typeof TEXT_ALIGNMENTS;
export type TypographySize = keyof typeof TYPOGRAPHY_SIZES;
export type TypographyPreset = keyof typeof TYPOGRAPHY_PRESETS;