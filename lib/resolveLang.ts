
import { notFound } from 'next/navigation';

const SUPPORTED_LOCALES = ['en', 'es'] as const;
type SupportedLocale = typeof SUPPORTED_LOCALES[number];

export async function resolveLang(params: Promise<{ lang: string }>): Promise<SupportedLocale> {
    const { lang } = await params;

    if (!SUPPORTED_LOCALES.includes(lang as SupportedLocale)) {
        notFound();
    }

    return lang as SupportedLocale;
}