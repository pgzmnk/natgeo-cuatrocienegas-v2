export const SCROLL_PIN_CONFIG = {
  FADE_OUT_DURATION: 0.8,
  FADE_IN_DURATION: 0.6,
} as const;

export const calculateSequencePinEnd = (sectionCount: number, hasFadeOut: boolean = false): string => {
  const baseDistance = sectionCount * 100;
  const fadeOutDistance = hasFadeOut ? 80 : 0;
  return `+=${baseDistance + fadeOutDistance}vh`;
};

export const calculateSequenceHeight = (sectionCount: number, hasFadeOut: boolean = false): string => {
  const baseDistance = sectionCount * 100;
  const fadeOutDistance = hasFadeOut ? 80 : 0;
  return `${baseDistance + fadeOutDistance}vh`;
};

export const calculateSnapPinEnd = (itemCount: number): string => {
  return `+=${(itemCount + 1) * 100}vh`;
};
