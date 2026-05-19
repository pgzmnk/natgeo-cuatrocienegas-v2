import sharp from 'sharp';

export interface TransformedImage {
    jpeg: { buffer: Buffer; contentType: 'image/jpeg' };
    webp: { buffer: Buffer; contentType: 'image/webp' };
}

export class ImageFetchError extends Error {
    constructor(url: string, cause: unknown) {
        const detail = cause instanceof Error ? cause.message : String(cause);
        super(`Failed to fetch image ${url}: ${detail}`);
        this.name = 'ImageFetchError';
    }
}

const DEFAULT_TIMEOUT_MS = 30_000;
const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

export async function fetchAndTransform(
    imageUrl: string,
    opts: { webpMaxWidth?: number; webpQuality?: number; timeoutMs?: number } = {},
): Promise<TransformedImage> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);

    let response: Response;
    try {
        response = await fetch(imageUrl, {
            signal: ac.signal,
            headers: { 'user-agent': USER_AGENT, accept: 'image/*' },
        });
    } catch (err) {
        clearTimeout(timer);
        throw new ImageFetchError(imageUrl, err);
    }
    clearTimeout(timer);

    if (!response.ok) {
        throw new ImageFetchError(imageUrl, new Error(`HTTP ${response.status}`));
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.startsWith('image/')) {
        throw new ImageFetchError(imageUrl, new Error(`unexpected content-type: ${contentType}`));
    }

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    const webpBuffer = await sharp(buffer)
        .rotate()
        .resize({ width: opts.webpMaxWidth ?? 1280, withoutEnlargement: true })
        .webp({ quality: opts.webpQuality ?? 80 })
        .toBuffer();

    return {
        jpeg: { buffer, contentType: 'image/jpeg' },
        webp: { buffer: webpBuffer, contentType: 'image/webp' },
    };
}
