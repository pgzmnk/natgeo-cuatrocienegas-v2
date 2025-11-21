'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

export function useLocale() {
    const pathname = usePathname();

    const locale = useMemo(() => {
        const segments = pathname.split('/');
        const localeFromPath = segments[1];
        return (localeFromPath === 'es' || localeFromPath === 'en') ? localeFromPath : 'en';
    }, [pathname]);

    return {
        locale,
        isSpanish: locale === 'es'
    };
}