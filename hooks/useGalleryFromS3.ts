import yaml from 'js-yaml';
import { useEffect, useState } from 'react';

const S3_BASE = 'https://geoml-fused.s3.us-west-2.amazonaws.com/images/lightroom_scrape';

export type GalleryPhoto = {
    idx: number;          // 0-indexed
    plate_no: number;     // 1-indexed (= meta.yaml index)
    webp: string;         // full URL
    jpg: string;          // full URL
    title: string;        // from meta.yaml alt (often empty today)
    credit: string;       // parsed from meta.yaml description; empty → caller falls back
};

export type GalleryState =
    | { status: 'loading' }
    | { status: 'ok'; photos: GalleryPhoto[]; description: string }
    | { status: 'fallback' };

type MetaYaml = {
    description?: string;
    images?: Array<{ index: number; file: string; webp: string; alt?: string }>;
};

function parseCredit(description: string | undefined): string {
    if (!description) return '';
    const m = /\bby\s+(.+?)\s*$/i.exec(description);
    return m?.[1]?.trim() ?? '';
}

export function useGalleryFromS3(slug: string | null): GalleryState {
    const [state, setState] = useState<GalleryState>({ status: 'loading' });

    useEffect(() => {
        if (!slug) {
            setState({ status: 'fallback' });
            return;
        }

        let cancelled = false;
        setState({ status: 'loading' });

        fetch(`${S3_BASE}/${slug}/meta.yaml`, { cache: 'force-cache' })
            .then((r) => {
                if (!r.ok) throw new Error(`s3 ${r.status}`);
                return r.text();
            })
            .then((text) => {
                const meta = yaml.load(text) as MetaYaml | null;
                if (!meta || !Array.isArray(meta.images) || meta.images.length === 0) {
                    throw new Error('empty meta');
                }
                const credit = parseCredit(meta.description);
                const photos: GalleryPhoto[] = meta.images.map((img, i) => ({
                    idx: i,
                    plate_no: img.index,
                    webp: `${S3_BASE}/${slug}/${img.webp}`,
                    jpg: `${S3_BASE}/${slug}/${img.file}`,
                    title: (img.alt ?? '').trim(),
                    credit,
                }));
                if (!cancelled) {
                    setState({ status: 'ok', photos, description: meta.description ?? '' });
                }
            })
            .catch(() => {
                if (!cancelled) setState({ status: 'fallback' });
            });

        return () => {
            cancelled = true;
        };
    }, [slug]);

    return state;
}
