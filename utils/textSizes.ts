/**
 * Reusable text size mapping following Tailwind's font size scale
 * Makes it easier for admins and editors to understand sizes
 */

export type TextSize = 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | '8xl' | '9xl';

export const textSizeMap: Record<TextSize, string> = {
  'xs': 'text-xs',
  'sm': 'text-sm',
  'base': 'text-base',
  'lg': 'text-lg',
  'xl': 'text-xl',
  '2xl': 'text-2xl',
  '3xl': 'text-3xl',
  '4xl': 'text-4xl',
  '5xl': 'text-5xl',
  '6xl': 'text-6xl',
  '7xl': 'text-7xl',
  '8xl': 'text-8xl',
  '9xl': 'text-9xl'
};

// Responsive clamp values for fluid typography
export const responsiveTextSizeMap: Record<TextSize, string> = {
  'xs': 'clamp(0.75rem, 0.5rem + 1vw, 0.75rem)',
  'sm': 'clamp(0.875rem, 0.6rem + 1.2vw, 0.875rem)',
  'base': 'clamp(1rem, 0.8rem + 1vw, 1.125rem)',
  'lg': 'clamp(1.125rem, 0.9rem + 1.2vw, 1.25rem)',
  'xl': 'clamp(1.125rem, 0.9rem + 1.5vw, 1.5rem)',
  '2xl': 'clamp(1.25rem, 1rem + 1.8vw, 1.875rem)',
  '3xl': 'clamp(1.375rem, 1rem + 2.2vw, 2.25rem)',
  '4xl': 'clamp(1.5rem, 1rem + 3vw, 3rem)',
  '5xl': 'clamp(1.5rem, 1rem + 4vw, 3.75rem)',
  '6xl': 'clamp(1.625rem, 1rem + 5vw, 4.5rem)',
  '7xl': 'clamp(1.75rem, 1rem + 6vw, 5.5rem)',
  '8xl': 'clamp(2rem, 1rem + 7vw, 6.5rem)',
  '9xl': 'clamp(2.25rem, 1rem + 9vw, 8rem)'
};

export const getTextSizeClass = (size: TextSize): string => {
  return textSizeMap[size] || textSizeMap['base'];
};

export const getResponsiveTextSize = (size: TextSize): string => {
  return responsiveTextSizeMap[size] || responsiveTextSizeMap['base'];
};
