import { parseArgs } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import yaml from 'js-yaml';

import { scrapeLightroomGallery, LightroomScrapeEmptyError } from './lib/scrape-lightroom-page';
import { fetchAndTransform } from './lib/transform-image';
import { uploadObject, listPrefixKeys, deletePrefix } from './lib/s3';
import { concurrentMap } from './lib/concurrent-map';
import { buildMeta, serializeMeta } from './lib/meta-yaml';

function loadDotenv(): void {
    const path = resolve(process.cwd(), '.env');
    if (!existsSync(path)) return;
    const text = readFileSync(path, 'utf8');
    for (const rawLine of text.split('\n')) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq === -1) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if (value.endsWith(';')) value = value.slice(0, -1).trim();
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }
        if (process.env[key] === undefined) {
            process.env[key] = value;
        }
    }
}

loadDotenv();

const USAGE = `Usage:
  npm run scrape:lightroom -- --url <share-url> --name <slug> [options]
  npm run scrape:lightroom -- --list <yaml-path> [options]

Single-gallery mode:
  --url <url>              Lightroom share URL.
  --name <slug>            Folder name (kebab-case; used to prefix filenames).

List mode:
  --list <path>            YAML file of { name, url, description? } entries.
                           See public/lightrooms.yaml for the schema.

Options (apply to both modes):
  --limit <n>              Stop after N images per gallery (default: no limit).
  --webp-max-width <px>    WebP max width in pixels (default: 1280).
  --webp-quality <n>       WebP quality 1-100 (default: 80).
  --concurrency <n>        Parallel downloads per gallery (default: 5).
  --no-overwrite           Abort if a destination prefix already has objects.
  --dry-run                Run scrape + transforms, skip all S3 writes.
  -h, --help               Print this and exit.
`;

const NAME_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

interface SharedOptions {
    limit?: number;
    webpMaxWidth: number;
    webpQuality: number;
    concurrency: number;
    noOverwrite: boolean;
    dryRun: boolean;
}

interface GalleryJob {
    url: string;
    name: string;
    description?: string;
}

interface CliArgs extends SharedOptions {
    listPath?: string;
    singleJob?: GalleryJob;
}

function parsePositiveInt(val: string | undefined, label: string): number | undefined {
    if (val === undefined) return undefined;
    const n = Number(val);
    if (!Number.isFinite(n) || Math.floor(n) !== n || n <= 0) {
        throw new Error(`Invalid --${label}: ${val} (expected positive integer)`);
    }
    return n;
}

function validateGalleryJob(job: { url: unknown; name: unknown; description?: unknown }, ctx: string): GalleryJob {
    if (typeof job.url !== 'string' || !job.url) {
        throw new Error(`${ctx}: missing or non-string "url"`);
    }
    if (typeof job.name !== 'string' || !job.name) {
        throw new Error(`${ctx}: missing or non-string "name"`);
    }
    let parsed: URL;
    try {
        parsed = new URL(job.url);
    } catch {
        throw new Error(`${ctx}: "url" is not a valid URL: ${job.url}`);
    }
    if (parsed.hostname !== 'lightroom.adobe.com') {
        throw new Error(`${ctx}: "url" host must be lightroom.adobe.com (got "${parsed.hostname}")`);
    }
    if (!NAME_RE.test(job.name)) {
        throw new Error(`${ctx}: "name" must match ${NAME_RE} (got "${job.name}")`);
    }
    const description = typeof job.description === 'string' ? job.description : undefined;
    return { url: job.url, name: job.name, description };
}

function parseCliArgs(): CliArgs {
    const { values } = parseArgs({
        options: {
            url: { type: 'string' },
            name: { type: 'string' },
            list: { type: 'string' },
            limit: { type: 'string' },
            'webp-max-width': { type: 'string' },
            'webp-quality': { type: 'string' },
            concurrency: { type: 'string' },
            'no-overwrite': { type: 'boolean', default: false },
            'dry-run': { type: 'boolean', default: false },
            help: { type: 'boolean', short: 'h', default: false },
        },
        strict: true,
    });

    if (values.help) {
        process.stdout.write(USAGE);
        process.exit(0);
    }

    const shared: SharedOptions = {
        limit: parsePositiveInt(values.limit, 'limit'),
        webpMaxWidth: parsePositiveInt(values['webp-max-width'], 'webp-max-width') ?? 1280,
        webpQuality: parsePositiveInt(values['webp-quality'], 'webp-quality') ?? 80,
        concurrency: parsePositiveInt(values.concurrency, 'concurrency') ?? 5,
        noOverwrite: Boolean(values['no-overwrite']),
        dryRun: Boolean(values['dry-run']),
    };

    if (values.list) {
        if (values.url || values.name) {
            throw new Error('--list is mutually exclusive with --url/--name');
        }
        return { ...shared, listPath: values.list };
    }

    if (!values.url || !values.name) {
        throw new Error('Either --list or both --url and --name are required (see --help)');
    }
    const singleJob = validateGalleryJob({ url: values.url, name: values.name }, '--url/--name');
    return { ...shared, singleJob };
}

function loadGalleryList(path: string): GalleryJob[] {
    const abs = resolve(process.cwd(), path);
    if (!existsSync(abs)) throw new Error(`--list file not found: ${abs}`);
    const raw = readFileSync(abs, 'utf8');
    const doc = yaml.load(raw);
    if (!doc || typeof doc !== 'object' || !Array.isArray((doc as { galleries?: unknown }).galleries)) {
        throw new Error(`${abs}: expected a top-level "galleries" array`);
    }
    const list = (doc as { galleries: unknown[] }).galleries;
    return list.map((entry, i) => {
        if (!entry || typeof entry !== 'object') {
            throw new Error(`${abs}: galleries[${i}] is not an object`);
        }
        return validateGalleryJob(entry as { url: unknown; name: unknown; description?: unknown }, `${abs}:galleries[${i}]`);
    });
}

function requireEnv(name: string): string {
    const v = process.env[name];
    if (!v) throw new Error(`Missing env var ${name}`);
    return v;
}

function fmtSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

interface JobResult {
    name: string;
    ok: boolean;
    error?: string;
    imageCount?: number;
}

async function processGallery(
    job: GalleryJob,
    shared: SharedOptions,
    env: { bucket: string; prefix: string },
): Promise<JobResult> {
    const galleryPrefix = `${env.prefix}/${job.name}/`;

    console.log(`\n━━ ${job.name} ━━`);
    console.log(`  url:         ${job.url}`);
    console.log(`  destination: s3://${env.bucket}/${galleryPrefix}`);

    // 1. Scrape
    console.log('[1/4] scraping gallery via headless Chromium…');
    let gallery: Awaited<ReturnType<typeof scrapeLightroomGallery>>;
    try {
        gallery = await scrapeLightroomGallery(job.url, { limit: shared.limit });
    } catch (err) {
        if (err instanceof LightroomScrapeEmptyError) {
            return { name: job.name, ok: false, error: `no images found at ${job.url}` };
        }
        return { name: job.name, ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    console.log(`      title:       ${gallery.title || '(empty)'}`);
    console.log(`      description: ${gallery.description || '(empty)'}`);
    console.log(`      images:      ${gallery.images.length}`);

    // 2. Pre-check / wipe
    if (!shared.dryRun) {
        console.log(`[2/4] checking destination prefix`);
        if (shared.noOverwrite) {
            const existing = await listPrefixKeys(env.bucket, galleryPrefix);
            if (existing.length > 0) {
                return {
                    name: job.name,
                    ok: false,
                    error: `--no-overwrite set and prefix has ${existing.length} existing object(s)`,
                };
            }
        } else {
            const deleted = await deletePrefix(env.bucket, galleryPrefix);
            if (deleted > 0) console.log(`      wiped ${deleted} prior object(s)`);
        }
    } else {
        console.log('[2/4] skipping pre-check (dry-run)');
    }

    // 3. Download + transform + upload
    console.log('[3/4] downloading + transforming + uploading…');
    const total = gallery.images.length;
    let okCount = 0;
    try {
        await concurrentMap(gallery.images, shared.concurrency, async (img, i) => {
            const idx = i + 1;
            const jpegKey = `${galleryPrefix}${job.name}_${idx}.jpg`;
            const webpKey = `${galleryPrefix}${job.name}_${idx}.webp`;
            const transformed = await fetchAndTransform(img.url, {
                webpMaxWidth: shared.webpMaxWidth,
                webpQuality: shared.webpQuality,
            });
            const jpegSize = transformed.jpeg.buffer.byteLength;
            const webpSize = transformed.webp.buffer.byteLength;
            if (!shared.dryRun) {
                await uploadObject({
                    bucket: env.bucket,
                    key: jpegKey,
                    body: transformed.jpeg.buffer,
                    contentType: transformed.jpeg.contentType,
                });
                await uploadObject({
                    bucket: env.bucket,
                    key: webpKey,
                    body: transformed.webp.buffer,
                    contentType: transformed.webp.contentType,
                });
            }
            okCount += 1;
            const tag = shared.dryRun ? ' [dry-run]' : '';
            console.log(
                `      [ok] ${idx}/${total} ${job.name}_${idx} ` +
                    `(jpeg ${fmtSize(jpegSize)}, webp ${fmtSize(webpSize)})${tag}`,
            );
        });
    } catch (err) {
        return {
            name: job.name,
            ok: false,
            error: err instanceof Error ? err.message : String(err),
            imageCount: okCount,
        };
    }

    // 4. meta.yaml
    console.log('[4/4] writing meta.yaml');
    const meta = buildMeta({
        name: job.name,
        description: job.description || gallery.description || gallery.title || job.name,
        sourceUrl: job.url,
        images: gallery.images.map((img) => ({ source_url: img.url, alt: img.alt ?? '' })),
    });
    if (!shared.dryRun) {
        await uploadObject({
            bucket: env.bucket,
            key: `${galleryPrefix}meta.yaml`,
            body: serializeMeta(meta),
            contentType: 'application/yaml',
            cacheControl: 'no-cache',
        });
    }

    return { name: job.name, ok: true, imageCount: okCount };
}

async function main(): Promise<void> {
    const args = parseCliArgs();

    const bucket = requireEnv('LIGHTROOM_SCRAPE_BUCKET');
    const prefix = requireEnv('LIGHTROOM_SCRAPE_PREFIX').replace(/\/+$/, '');
    requireEnv('AWS_REGION');
    requireEnv('AWS_ACCESS_KEY_ID');
    requireEnv('AWS_SECRET_ACCESS_KEY');

    const jobs: GalleryJob[] = args.singleJob ? [args.singleJob] : loadGalleryList(args.listPath!);

    console.log('Lightroom scrape →');
    console.log(`  jobs:        ${jobs.length}`);
    console.log(`  bucket:      s3://${bucket}/${prefix}/`);
    console.log(`  limit:       ${args.limit ?? 'unlimited'} per gallery`);
    console.log(`  webp:        max ${args.webpMaxWidth}px @ q${args.webpQuality}`);
    console.log(`  concurrency: ${args.concurrency}`);
    console.log(`  dry-run:     ${args.dryRun ? 'yes' : 'no'}`);

    const results: JobResult[] = [];
    for (const job of jobs) {
        const result = await processGallery(job, args, { bucket, prefix });
        results.push(result);
    }

    console.log('\n━━ summary ━━');
    let okJobs = 0;
    let totalImages = 0;
    for (const r of results) {
        if (r.ok) {
            okJobs += 1;
            totalImages += r.imageCount ?? 0;
            console.log(`  ✓ ${r.name} (${r.imageCount} images)`);
        } else {
            console.log(`  ✗ ${r.name}: ${r.error}`);
        }
    }
    console.log(
        `\n${okJobs}/${results.length} galleries succeeded, ${totalImages} total images` +
            `${args.dryRun ? ' [DRY RUN — no S3 writes]' : ''}`,
    );

    if (okJobs < results.length) process.exit(4);
}

main().catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`! ${msg}`);
    process.exit(1);
});
