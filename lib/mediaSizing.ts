export const MEDIA_SIZES = {
  heroPage: "100vw",
  heroDrawer: "(max-width: 767px) 100vw, (max-width: 1279px) 33vw, 30vw",
  mediaFullBleed: "100vw",
  richTextInline: "(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 70vw",
  articleGridColumn: "(max-width: 640px) 100vw, (max-width: 1024px) 100vw, 775px",
  twoColumnsImage: "(max-width: 1024px) 100vw, 775px",
  twoColumnsOneColumnImage: "(max-width: 1024px) 100vw, 1550px",
} as const;

export const SOURCE_WIDTHS = {
  landingCard: 320,
} as const;

export function getWebflowDrawerImageWidth(viewportWidth: number): number {
  if (viewportWidth <= 480) return 640;
  if (viewportWidth <= 768) return 768;
  if (viewportWidth <= 1280) return 960;
  return 1280;
}

export function getWebflowPageImageWidth(viewportWidth: number): number {
  if (viewportWidth <= 480) return 768;
  if (viewportWidth <= 1024) return 1024;
  if (viewportWidth <= 1440) return 1280;
  return 1600;
}

function appendWebflowWidthParam(src: string, width: number): string {
  if (!src.includes("uploads-ssl.webflow.com")) return src;
  if (src.includes("?")) return src;
  return `${src}?w=${width}`;
}

export function transformWebflowDrawerImageSrc(src: string, viewportWidth: number): string {
  return appendWebflowWidthParam(src, getWebflowDrawerImageWidth(viewportWidth));
}

export function transformWebflowPageImageSrc(src: string, viewportWidth: number): string {
  return appendWebflowWidthParam(src, getWebflowPageImageWidth(viewportWidth));
}
