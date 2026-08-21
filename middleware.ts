import { NextRequest, NextResponse } from 'next/server';

const SUPPORTED_LOCALES = ['en', 'es'] as const;
const DEFAULT_LOCALE = 'en';

type SupportedLocale = typeof SUPPORTED_LOCALES[number];

const isStaticAsset = (pathname: string): boolean => {
  return /\.(?:jpg|jpeg|gif|png|svg|webp|ico|ttf|woff|woff2|mp4|webm|mp3|pdf|css|js|glb|gltf|json|geojson|csv)$/.test(pathname);
};

const isSpecialFile = (pathname: string): boolean => {
  const specialFiles = [
    '/robots.txt',
    // Without this, /sitemap.xml is caught by the locale redirect below and sent
    // to /en/sitemap.xml, which 404s — while robots.txt advertises /sitemap.xml
    // to crawlers. See NAT-QA-16.
    '/sitemap.xml',
    '/manifest.json',
    '/favicon.ico',
    '/sw.js',
    '/apple-touch-icon.png',
    '/icon.png',
    '/apple-icon.png'
  ];

  return specialFiles.includes(pathname) ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/screenshots/') ||
    pathname.startsWith('/workbox-');
};

const getPreferredLocale = (request: NextRequest): SupportedLocale => {
  const acceptLanguage = request.headers.get('accept-language');

  if (!acceptLanguage) {
    return DEFAULT_LOCALE;
  }

  const languages = acceptLanguage
    .split(',')
    .map(lang => {
      const [locale, quality = 'q=1'] = lang.trim().split(';');
      const q = parseFloat(quality.replace('q=', ''));
      return { locale: locale.toLowerCase(), quality: q };
    })
    .sort((a, b) => b.quality - a.quality);

  for (const { locale } of languages) {
    if (SUPPORTED_LOCALES.includes(locale as SupportedLocale)) {
      return locale as SupportedLocale;
    }

    const languagePrefix = locale.split('-')[0];
    if (SUPPORTED_LOCALES.includes(languagePrefix as SupportedLocale)) {
      return languagePrefix as SupportedLocale;
    }
  }

  return DEFAULT_LOCALE;
};

const cleanDuplicateLocales = (pathname: string): { cleanPath: string; hasChange: boolean } => {
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length < 2) {
    return { cleanPath: pathname, hasChange: false };
  }

  const firstSegment = segments[0];
  const secondSegment = segments[1];

  const isFirstLocaleSupported = SUPPORTED_LOCALES.includes(firstSegment as SupportedLocale);

  const isSecondLocaleVariant = secondSegment && (
    secondSegment.includes('-') &&
    secondSegment.split('-')[0] === firstSegment
  );

  if (isFirstLocaleSupported && isSecondLocaleVariant) {
    const cleanedSegments = [firstSegment, ...segments.slice(2)];
    return {
      cleanPath: '/' + cleanedSegments.join('/'),
      hasChange: true
    };
  }

  return { cleanPath: pathname, hasChange: false };
};

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    isStaticAsset(pathname) ||
    isSpecialFile(pathname) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api')
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/slice-simulator')) {
    return NextResponse.next();
  }

  const { cleanPath, hasChange } = cleanDuplicateLocales(pathname);

  if (hasChange) {
    const redirectUrl = new URL(cleanPath + search, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  const processedPathname = cleanPath;

  const hasLocale = SUPPORTED_LOCALES.some(
    locale => processedPathname.startsWith(`/${locale}/`) || processedPathname === `/${locale}`
  );

  if (!hasLocale && processedPathname !== '/') {
    const redirectUrl = new URL(`/${DEFAULT_LOCALE}${processedPathname}${search}`, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  if (processedPathname === '/') {
    const preferredLocale = getPreferredLocale(request);
    const redirectUrl = new URL(`/${preferredLocale}${search}`, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  const response = NextResponse.next();
  response.headers.set('x-pathname', processedPathname);

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|_next/webpack-hmr|favicon.ico).*)',
  ],
};