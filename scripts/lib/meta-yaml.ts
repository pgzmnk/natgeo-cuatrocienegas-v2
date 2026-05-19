import yaml from 'js-yaml';

export interface MetaImage {
    index: number;
    file: string;
    webp: string;
    source_url: string;
    alt: string;
}

export interface GalleryMeta {
    version: 1;
    name: string;
    description: string;
    source_url: string;
    scraped_at: string;
    count: number;
    images: MetaImage[];
}

export function buildMeta(args: {
    name: string;
    description: string;
    sourceUrl: string;
    images: { source_url: string; alt: string }[];
}): GalleryMeta {
    const images: MetaImage[] = args.images.map((img, i) => {
        const index = i + 1;
        return {
            index,
            file: `${args.name}_${index}.jpg`,
            webp: `${args.name}_${index}.webp`,
            source_url: img.source_url,
            alt: img.alt,
        };
    });
    return {
        version: 1,
        name: args.name,
        description: args.description,
        source_url: args.sourceUrl,
        scraped_at: new Date().toISOString(),
        count: images.length,
        images,
    };
}

export function serializeMeta(meta: GalleryMeta): Buffer {
    return Buffer.from(
        yaml.dump(meta, { sortKeys: false, lineWidth: 120, noRefs: true }),
        'utf8',
    );
}
