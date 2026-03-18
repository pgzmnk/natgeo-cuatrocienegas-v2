import { ImageResponse } from 'next/og';
import { createClient } from '@/prismicio';
import { getFullLocale, SimpleLocale } from '@/i18n';
import { getDocumentType, PrismicDocumentType } from '@/utils/documentType';
import { asImageSrc, asText } from '@prismicio/client';

export const runtime = 'nodejs';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

type Props = { params: Promise<{ lang: string; slug?: string[] }> };

async function fetchDocument(docType: PrismicDocumentType, uid: string, fullLocale: string) {
    const client = createClient();

    switch (docType) {
        case PrismicDocumentType.MAP:
            return await client.getSingle('map2', { lang: fullLocale });
        case PrismicDocumentType.HOME:
            return await client.getSingle('home_page', { lang: fullLocale });
        case PrismicDocumentType.ARTICLE_POST:
            return await client.getByUID('article_post', uid, { lang: fullLocale });
        case PrismicDocumentType.MAP2:
            return await client.getSingle('map2', { lang: fullLocale });
        default:
            return await client.getByUID('page', uid, { lang: fullLocale });
    }
}

export default async function Image({ params }: Props) {
    const { lang, slug = [] } = await params;
    const { docType, uid } = getDocumentType(slug, lang as SimpleLocale);

    let title = 'Cuatro Ciénegas';
    let imageUrl: string | null = null;

    try {
        const page = await fetchDocument(docType, uid, getFullLocale(lang as SimpleLocale));
        const data = page.data as {
            meta_title?: string;
            meta_image?: Parameters<typeof asImageSrc>[0];
            article_title?: Parameters<typeof asText>[0];
            article_main_image?: Parameters<typeof asImageSrc>[0];
        };

        title =
            data.meta_title ||
            (data.article_title ? asText(data.article_title) : '') ||
            'Cuatro Ciénegas';

        // Prefer meta_image, fall back to article_main_image
        const imgField = data.meta_image || data.article_main_image;
        if (imgField) {
            imageUrl = asImageSrc(imgField, {
                w: 1200,
                h: 630,
                fit: 'crop',
            });
        }
    } catch {
        // fallback to defaults
    }

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    position: 'relative',
                    backgroundColor: '#0a1628',
                    fontFamily: 'sans-serif',
                }}
            >
                {/* Background image */}
                {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={imageUrl}
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            opacity: 0.6,
                        }}
                        alt=""
                    />
                )}
                {/* Gradient overlay */}
                <div
                    style={{
                        position: 'absolute',
                        inset: 0,
                        background:
                            'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 60%, transparent 100%)',
                    }}
                />
                {/* Text */}
                <div
                    style={{
                        position: 'absolute',
                        bottom: 60,
                        left: 60,
                        right: 60,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                    }}
                >
                    <div
                        style={{
                            color: '#F5E642',
                            fontSize: 18,
                            letterSpacing: 3,
                            textTransform: 'uppercase',
                        }}
                    >
                        Cuatro Ciénegas
                    </div>
                    <div
                        style={{
                            color: '#ffffff',
                            fontSize: 56,
                            fontWeight: 700,
                            lineHeight: 1.1,
                        }}
                    >
                        {title}
                    </div>
                </div>
            </div>
        ),
        { ...size },
    );
}
