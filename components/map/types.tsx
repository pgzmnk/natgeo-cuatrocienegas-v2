import { SimpleLocale } from '@/i18n';

export interface LocationData {
    id: string;
    title: string;
    name: string;
    description: string;
    coordinates: [number, number];
    uid: string;
    locale: SimpleLocale;
    url: string;
    enabled: boolean;
    imageUrl?: string;
}
