# Lightroom Gallery Scraper CLI — Implementation Plan

## Overview

A local CLI script that takes a Lightroom shared‑gallery URL (e.g. `https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6`) plus a short name slug (e.g. `pozachurince`), opens the page in headless Chromium, downloads every image, saves each as both an original JPEG and a downscaled WebP variant into `s3://geoml-fused/images/lightroom_scrape/<name>/`, and writes a sidecar `meta.yaml` inside that same subfolder describing the gallery and its images.

This is **ingest only** — consuming these images in the `/map` drawer is a future step (the drawer's current Lightroom integration is an iframe embed, not a self‑hosted gallery; see `thoughts/shared/research/2026-05-19-map-drawer-image-pipeline.md`).

## Current State Analysis

- **No scraping infrastructure exists.** The repo has no `@aws-sdk/*`, `sharp`, `puppeteer`, or `cheerio` dependencies (`package.json:13-37`).
- **Playwright is already a devDep** (`@playwright/test ^1.49.0`, `package.json:39`) and is used by `npm run test:e2e`.
- **No TypeScript script runner** is installed — there's no `tsx`/`ts-node`/`bun` in `devDependencies`. The existing `scripts` block only runs `next`, `eslint`, `slicemachine`, and `playwright test` (`package.json:5-12`).
- **No `scripts/` directory** at the repo root for one‑off Node/TS scripts.
- **Lightroom integration today** is iframe‑only via `lib/webflow.ts:124-276` (`applyLightroomBlackThemeParams`, `isTrustedLightroomEmbed`) and `components/map/ArticleDrawerContent.tsx:420-491`. None of that code is touched by this plan.
- **S3 bucket `geoml-fused`** is referenced from `public/tilesets.json` (read‑only consumption of 3D tilesets in `us-west-2`). It has no programmatic writer in the repo today.
- **Existing CLI/admin pattern for "destructive in prod" operations** lives in `app/api/tilesets/route.ts:58-157`, which blocks the action when `NODE_ENV === "production"`. Same spirit applies here — this script is dev‑only by virtue of being a CLI, not a deployed endpoint.

## Desired End State

After this plan is complete:

- Running `npm run scrape:lightroom -- --url <share-url> --name <slug>` produces:
  - `s3://geoml-fused/images/lightroom_scrape/<slug>/<slug>_<idx>.jpg` for every image in the gallery, starting at `<slug>_1.jpg`.
  - A WebP sibling `<slug>_<idx>.webp` (max width 1280px, quality 80) next to each JPEG.
  - A sidecar `s3://geoml-fused/images/lightroom_scrape/<slug>/meta.yaml` describing the gallery (`name`, `description`, `source_url`, `count`, `scraped_at`) plus per‑image metadata (`file`, `webp`, `source_url`, `alt`).
- A second run with the same `--name` wipes the subfolder and rewrites everything — both the image objects and the sidecar `meta.yaml` (`--no-overwrite` errors if the prefix already has objects).
- The CLI logs a one‑line summary per uploaded file and a final summary `Uploaded N images (2N objects) to s3://geoml-fused/images/lightroom_scrape/<slug>/`.
- No new runtime code is shipped to Vercel — `tsx`, `sharp`, `@aws-sdk/client-s3`, `js-yaml`, and the script itself are excluded from the production app bundle.

### Key Discoveries

- The drawer's current Lightroom flow consumes `lightroom.adobe.com` URLs via Webflow CMS field variants (`lib/webflow.ts:13-68`, `app/api/webflow/[slug]/route.ts:24`). The new CLI does **not** touch that path; it is an out‑of‑band ingest.
- Lightroom share pages are React SPAs — initial HTML carries no `<img src>` for gallery photos. A headless browser is required to render the grid before image URLs become accessible.
- Lightroom serves multiple renditions per asset (typically `_/p/{assetId}/2048`, `1280`, etc.). The 2048px rendition is the largest publicly accessible one without auth on most shares.
- `playwright-core` Chromium download happens on `npm install` of `@playwright/test`. No additional binary install is required for local CLI use.

## What We're NOT Doing

- **No HTTP endpoint.** Decided in scoping: CLI only.
- **No drawer integration.** Article images today still come from Webflow rich text / Prismic; serving scraped S3 images is a follow‑up.
- **No bucket creation, ACL changes, or IAM policy work.** Assumes `geoml-fused` is writable by the credentials in `.env`.
- **No private/login‑required Lightroom share support.** Only public share links.
- **No JPEG re-encoding.** Originals stored verbatim. Only the WebP variant goes through `sharp`.
- **No image deduplication, GC of old scrapes, or rollback semantics.**
- **No commit of `meta.yaml` to the repo.** Each gallery's yaml lives only in S3 next to its images.
- **No parent / cross‑gallery index file.** Discovery of "what galleries exist" is a future concern (an S3 `ListObjects` against the prefix is enough).
- **No retry / resume on partial failures beyond what's described in Phase 4.**

## Implementation Approach

A single TypeScript CLI in `scripts/scrape-lightroom.ts` glues together four small modules under `scripts/lib/`. The script runs locally via `tsx`, talks to Playwright, S3, and `sharp` — none of those land in the Next.js bundle because they are only referenced from `scripts/` and `devDependencies`.

The hardest piece is reliably extracting image rendition URLs from the rendered Lightroom page. The approach combines two signals for robustness:

1. **Network interception** — `page.on('response')` collects every response whose URL matches the Lightroom rendition path pattern (e.g. `/v2/spaces/.../renditions/2048`). This catches lazy-loaded images.
2. **DOM scrape fallback** — after the grid finishes loading, `page.evaluate()` reads all `<img>` elements inside the gallery container and dedupes by asset ID.

We scroll the page to the bottom in small increments to force virtualized rows to render. The script collects rendition URLs in DOM order so `_1` corresponds to the first visible image.

---

## Phase 1: Dependencies, env, and scripts

### Overview
Add the four packages the CLI needs, document the new env vars, and wire up the `npm run scrape:lightroom` command. Nothing in this phase is loaded by the Next.js app at runtime.

### Changes Required

#### 1. `package.json`
**File**: `package.json`
**Changes**:
- Add to `devDependencies`:
  - `tsx@^4.19.2` — TypeScript script runner.
  - `@aws-sdk/client-s3@^3.682.0` — S3 PutObject/GetObject/HeadObject/ListObjectsV2.
  - `sharp@^0.34.1` — WebP encoder.
  - `js-yaml@^4.1.0` and `@types/js-yaml@^4.0.9` — parse/serialize the index file.
- Add to `scripts`:
  ```json
  "scrape:lightroom": "tsx scripts/scrape-lightroom.ts"
  ```

These are devDependencies — `next build` does not bundle them and Vercel will not install them in the production build (`NODE_ENV=production` strips devDeps).

#### 2. `.env` (local only — not committed)
**File**: `.env`
**Changes**: append, with values supplied by PG:
```
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-west-2
LIGHTROOM_SCRAPE_BUCKET=geoml-fused
LIGHTROOM_SCRAPE_PREFIX=images/lightroom_scrape
```

The `LIGHTROOM_SCRAPE_*` vars exist so the script never hardcodes bucket/prefix. They are read only from within `scripts/`.

#### 3. `.gitignore`
**File**: `.gitignore`
**Changes**: confirm `.env` is already ignored (it is — verified during research). No change needed unless missing.

### Success Criteria

#### Automated Verification:
- [x] `npm install` completes without errors. (162 packages added; vulnerabilities are pre‑existing.)
- [x] `npx tsx --version` resolves (proves `tsx` is installed). → `tsx v4.22.3`.
- [ ] `npm run scrape:lightroom -- --help` exits 0 once the script exists (placeholder in Phase 6).
- [ ] `npm run lint` passes — currently the repo has 584 pre‑existing errors / 27,332 warnings (`hooks/`, `slices/`, `tests/`); none introduced by Phase 1. Not gating this phase, but noting.
- [x] `npm run build` succeeds, proving none of the new devDeps leaked into the app bundle. (Required `rm -rf .next` once to clear stale codegen — unrelated to our changes.)

#### Manual Verification:
- [ ] `AWS_ACCESS_KEY_ID` etc. set in `.env`, never logged.
- [ ] `next dev` still starts; no new warnings.

**Implementation Note**: pause for manual confirmation that env vars are populated and the bundle is unaffected before Phase 2.

---

## Phase 2: Lightroom scraper module

### Overview
A pure function that opens the share URL in Playwright, returns metadata + an ordered list of image URLs. No S3 or sharp here.

### Changes Required

#### 1. `scripts/lib/scrape-lightroom-page.ts`
**File**: `scripts/lib/scrape-lightroom-page.ts` (new)
**Exports**:
```ts
export interface ScrapedGallery {
  title: string;
  description: string;
  sourceUrl: string;
  images: { url: string; alt: string | null }[];
}

export async function scrapeLightroomGallery(
  shareUrl: string,
  opts?: { limit?: number; timeoutMs?: number },
): Promise<ScrapedGallery>;
```

**Behavior**:
- Launches `chromium.launch({ headless: true })` from `playwright` (re-exported via `@playwright/test`). Importing `playwright` directly works because `@playwright/test` depends on it.
- Sets viewport to `1440x900` so the grid lays out predictably.
- Registers `page.on('response', …)` and accumulates URLs whose `Content-Type` starts with `image/` AND whose URL host is on `lightroom.adobe.com` AND path matches `/v2c?/spaces/.+/(assets|renditions)`. Stored in a `Map<assetId, url>` to dedupe — the asset id is the path segment immediately before `renditions`.
- `page.goto(shareUrl, { waitUntil: 'networkidle', timeout: opts?.timeoutMs ?? 60000 })`.
- Scrolls the page in 800px increments with 250ms pauses until `scrollHeight` stops growing for two consecutive iterations or `limit` images are captured.
- Extracts metadata in `page.evaluate()`:
  ```ts
  const title = document.querySelector('meta[property="og:title"]')?.getAttribute('content')
    ?? document.title;
  const description = document.querySelector('meta[property="og:description"]')?.getAttribute('content')
    ?? document.querySelector('meta[name="description"]')?.getAttribute('content')
    ?? '';
  ```
- Cross‑checks the rendition map against DOM `<img>` elements inside the gallery; uses DOM order to produce the final ordered list. Images present in DOM but missing from the rendition map are queried by `img.src`.
- Closes the browser in `finally`.
- Returns the `ScrapedGallery`.

**Notes**:
- This file does **no** disk I/O and no network I/O outside Playwright. It is straightforward to unit‑test in isolation.
- If `images` is empty after scrape, throw `LightroomScrapeEmptyError` so the CLI can exit 2.

### Success Criteria

#### Automated Verification:
- [x] Typecheck passes — covered by `npm run build`, which type‑checks all `**/*.ts` including `scripts/` via the root tsconfig. No separate `tsconfig.scripts.json` was needed.
- [ ] `npm run lint` passes — pre‑existing failures only; nothing from this file.

#### Manual Verification:
- [ ] Calling `scrapeLightroomGallery('https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6')` in a throwaway `tsx` REPL returns ≥1 image with a URL on `lightroom.adobe.com` and a non‑empty title.
- [ ] The same call with `--limit 5` returns exactly 5 images.
- [ ] Image order in the result matches DOM order on the rendered page (eyeball the first three thumbnails).

**Implementation Note**: pause after the manual smoke test confirms the scraper actually works against the live URL.

---

## Phase 3: Image transform

### Overview
Given a single Lightroom rendition URL, fetch the bytes once and produce two buffers: the JPEG original (passthrough) and a 1280px WebP encoded with `sharp`.

### Changes Required

#### 1. `scripts/lib/transform-image.ts`
**File**: `scripts/lib/transform-image.ts` (new)
**Exports**:
```ts
export interface TransformedImage {
  jpeg: { buffer: Buffer; contentType: 'image/jpeg' };
  webp: { buffer: Buffer; contentType: 'image/webp' };
}

export async function fetchAndTransform(
  imageUrl: string,
  opts?: { webpMaxWidth?: number; webpQuality?: number },
): Promise<TransformedImage>;
```

**Behavior**:
- `fetch(imageUrl, { headers: { 'user-agent': '…' } })` with a 30s timeout (AbortController).
- Verifies `response.ok` and a `Content-Type` starting with `image/`.
- Reads the body as a `Uint8Array` → `Buffer`.
- `sharp(buffer).rotate().resize({ width: opts?.webpMaxWidth ?? 1280, withoutEnlargement: true }).webp({ quality: opts?.webpQuality ?? 80 }).toBuffer()` → the WebP variant.
- Returns both buffers. The original buffer is reused verbatim for the JPEG; we do NOT re‑encode it.
- Throws `ImageFetchError` on network/HTTP failure so the caller can decide whether to abort the whole run or just skip the image.

### Success Criteria

#### Automated Verification:
- [x] Typecheck passes (via `npm run build`).
- [ ] A small smoke test (`tsx -e "…"`) fetching one public JPEG returns both buffers with non‑zero length.

#### Manual Verification:
- [ ] WebP output written to disk and opened in a viewer renders correctly at 1280px.
- [ ] JPEG output is byte‑identical to the source (`shasum` matches).

---

## Phase 4: S3 upload module

### Overview
Wrap the S3 v3 client in two small helpers that the orchestrator will call: `uploadObject` for individual images, and `objectExists` / `listPrefix` for overwrite/idempotency checks.

### Changes Required

#### 1. `scripts/lib/s3.ts`
**File**: `scripts/lib/s3.ts` (new)
**Exports**:
```ts
export const s3 = new S3Client({ region: process.env.AWS_REGION! });

export async function uploadObject(args: {
  bucket: string;
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<void>;

export async function listPrefixKeys(bucket: string, prefix: string): Promise<string[]>;

export async function deletePrefix(bucket: string, prefix: string): Promise<number>;

export async function getObjectIfExists(bucket: string, key: string): Promise<Buffer | null>;
```

**Behavior**:
- `uploadObject` uses `PutObjectCommand` with `Bucket`, `Key`, `Body`, `ContentType`, `CacheControl: 'public, max-age=31536000, immutable'` for images. The `meta.yaml` upload passes `cacheControl: 'no-cache'` instead. No ACL (the bucket already has whatever policy it has — out of scope).
- `listPrefixKeys` paginates `ListObjectsV2Command`.
- `deletePrefix` uses `DeleteObjectsCommand` in batches of 1000. Called both for `--no-overwrite` precheck (via `listPrefixKeys`) and for the wipe step before re‑uploading.
- `getObjectIfExists` uses `GetObjectCommand`; returns `null` on `NoSuchKey`. Not strictly needed today (we never read S3 back) — included so callers can probe object existence without an extra import; safe to drop if YAGNI bites.

#### 2. Concurrency helper
**File**: `scripts/lib/concurrent-map.ts` (new, ~25 LOC)
**Exports**: `concurrentMap<T, R>(items: T[], limit: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]>` — used by the orchestrator to pipeline image downloads + uploads with a max of 5 in flight.

### Success Criteria

#### Automated Verification:
- [x] Typecheck passes (via `npm run build`). `s3.ts` was refactored to a lazy singleton so it doesn't read `AWS_REGION` at module‑eval time — keeps it importable without env loaded.
- [ ] Dry‑run upload (e.g. `BUCKET=fake` with the SDK pointed at a local mock) shows the correct `Bucket`/`Key`/`ContentType` per call. (Folded into the full CLI dry‑run below.)

#### Manual Verification:
- [ ] `uploadObject` succeeds against `geoml-fused` with a 1‑byte test object, and that object is listable in the AWS console.
- [ ] The test object is then deleted via `deletePrefix`.

---

## Phase 5: Per‑gallery `meta.yaml`

### Overview
Build a YAML document for the scraped gallery and write it to `s3://<bucket>/<prefix>/<name>/meta.yaml` as the last step of the run (so partial failures never leave a `meta.yaml` claiming images that aren't there). No read‑modify‑write — each run produces a fresh document because Phase 6 wipes the subfolder first.

### Schema

```yaml
version: 1
name: pozachurince
description: "Poza Churince — Cuatro Ciénegas"
source_url: https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6
scraped_at: 2026-05-19T20:31:19Z
count: 47
images:
  - index: 1
    file: pozachurince_1.jpg
    webp: pozachurince_1.webp
    source_url: https://lightroom.adobe.com/v2c/spaces/.../renditions/2048
    alt: ""
  - index: 2
    file: pozachurince_2.jpg
    webp: pozachurince_2.webp
    source_url: https://lightroom.adobe.com/v2c/spaces/.../renditions/2048
    alt: "Sunset over the lagoon"
  # ...
```

`description` falls back to `name` if Lightroom returns an empty `og:description` AND `og:title`. `alt` is the empty string when the page doesn't expose one.

### Changes Required

#### 1. `scripts/lib/meta-yaml.ts`
**File**: `scripts/lib/meta-yaml.ts` (new)
**Exports**:
```ts
export interface MetaImage {
  index: number;
  file: string;       // e.g. pozachurince_1.jpg
  webp: string;       // e.g. pozachurince_1.webp
  source_url: string;
  alt: string;
}

export interface GalleryMeta {
  version: 1;
  name: string;
  description: string;
  source_url: string;
  scraped_at: string; // ISO
  count: number;
  images: MetaImage[];
}

export function buildMeta(args: {
  name: string;
  description: string;
  sourceUrl: string;
  images: { source_url: string; alt: string }[];
}): GalleryMeta;

export function serializeMeta(meta: GalleryMeta): Buffer;
```

**Behavior**:
- `buildMeta` zips the input images into `MetaImage[]` (1‑indexed) deriving `file`/`webp` filenames from `name` + index.
- `serializeMeta` wraps `js-yaml.dump(meta, { sortKeys: false, lineWidth: 120, noRefs: true })` and returns a UTF‑8 `Buffer`.

The actual S3 PUT is done by the orchestrator via `uploadObject({ key: '<prefix>/<name>/meta.yaml', body: serializeMeta(meta), contentType: 'application/yaml' })` — Phase 4's helper already does this with `CacheControl: 'no-cache'` when the content type starts with `application/yaml`. (If we keep `uploadObject` single‑purpose, the orchestrator can pass `cacheControl` explicitly; trivial detail.)

### Success Criteria

#### Automated Verification:
- [x] Typecheck passes (via `npm run build`).
- [ ] Round‑trip sanity check (no S3): `js-yaml.load(serializeMeta(buildMeta(sample)))` deep‑equals the original `GalleryMeta`.

#### Manual Verification:
- [ ] After one CLI run, `aws s3 cp s3://geoml-fused/images/lightroom_scrape/<name>/meta.yaml -` prints a well‑formed YAML with the expected fields and image count.
- [ ] A second run with the same `--name --limit 1` overwrites the meta.yaml so it shows `count: 1` and only one entry in `images:`.

---

## Phase 6: Orchestrator CLI

### Overview
The user-facing `scripts/scrape-lightroom.ts` that argues, calls the modules, and reports. This is the only file with side effects from the user's perspective.

### Changes Required

#### 1. `scripts/scrape-lightroom.ts`
**File**: `scripts/scrape-lightroom.ts` (new)
**CLI shape**:
```
Usage: scrape:lightroom -- --url <share-url> --name <slug> [options]

Required:
  --url <url>              Lightroom share URL.
  --name <slug>            Folder name (kebab-case; used to prefix filenames).

Options:
  --limit <n>              Stop after N images (default: no limit).
  --webp-max-width <px>    WebP max width in pixels (default: 1280).
  --webp-quality <n>       WebP quality 1-100 (default: 80).
  --concurrency <n>        Parallel downloads (default: 5).
  --no-overwrite           Abort if the destination prefix already has objects.
  --dry-run                Run scrape + transforms, skip all S3 writes.
  -h, --help               Print this and exit.
```

**Validation**:
- `--name` must match `/^[a-z0-9][a-z0-9-]{0,63}$/`. Reject otherwise.
- `--url` must parse as a URL and its hostname must be `lightroom.adobe.com`.

**Flow**:
1. Parse + validate args. Print resolved config (mask credentials).
2. `const gallery = await scrapeLightroomGallery(url, { limit })`. Bail if empty.
3. If `--no-overwrite`, call `listPrefixKeys(bucket, '<prefix>/<name>/')` and abort if non‑empty.
4. Otherwise call `deletePrefix(bucket, '<prefix>/<name>/')` to clear stale objects from a prior run.
5. For each image in order (1‑indexed), via `concurrentMap` with the concurrency limit:
   a. `const { jpeg, webp } = await fetchAndTransform(image.url, …)`
   b. `await uploadObject({ bucket, key: '<prefix>/<name>/<name>_<idx>.jpg', body: jpeg.buffer, contentType: jpeg.contentType })`
   c. `await uploadObject({ … '<name>_<idx>.webp' …, body: webp.buffer, contentType: webp.contentType })`
   d. Log `[ok] N/total <name>_<idx>.jpg + .webp`.
6. Build the per‑gallery `meta.yaml`:
   ```ts
   const meta = buildMeta({
     name,
     description: gallery.description || gallery.title || name,
     sourceUrl: url,
     images: gallery.images.map(img => ({ source_url: img.url, alt: img.alt ?? '' })),
   });
   await uploadObject({
     bucket,
     key: `<prefix>/<name>/meta.yaml`,
     body: serializeMeta(meta),
     contentType: 'application/yaml',
     cacheControl: 'no-cache',
   });
   ```
7. Print a final summary line and exit 0.

**Error handling**:
- Any error in scrape or transform/upload phases logs the error and exits non‑zero. Partial uploads are NOT cleaned up — the next run with the same name will clear them.
- Dry‑run skips steps 3, 4, the upload bodies of 5, and step 6; everything else (including the scrape and the WebP transform) still runs so you see what would happen.

### Success Criteria

#### Automated Verification:
- [x] `npm run scrape:lightroom -- --help` exits 0 and prints the usage block.
- [x] `npm run scrape:lightroom -- --url not-a-url --name foo` exits non‑zero with `! --url is not a valid URL: not-a-url`.
- [x] `npm run scrape:lightroom -- --url https://example.com/x --name foo` exits non‑zero with `! --url host must be lightroom.adobe.com (got "example.com")`.
- [x] `npm run scrape:lightroom -- --url <valid> --name Bad_Slug` exits non‑zero with `! --name must match /^[a-z0-9][a-z0-9-]{0,63}$/`.
- [x] Typecheck on `scripts/**` passes (via `npm run build`).
- [ ] `npm run lint` passes — pre‑existing repo failures only; none from `scripts/`.
- [x] `npm run build` succeeds (re‑confirms no production bundle pollution after all phases).

#### Manual Verification:
- [ ] `npm run scrape:lightroom -- --url https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6 --name pozachurince --limit 5 --dry-run` prints 5 image URLs and ends with "DRY RUN — no S3 writes".
- [ ] Without `--dry-run`, the same command produces 11 objects in `s3://geoml-fused/images/lightroom_scrape/pozachurince/` — 5 `.jpg` + 5 `.webp` named `pozachurince_1.jpg` through `pozachurince_5.webp`, plus one `meta.yaml`.
- [ ] `aws s3 cp s3://geoml-fused/images/lightroom_scrape/pozachurince/meta.yaml -` prints a well‑formed YAML with `name: pozachurince`, `count: 5`, and a 5‑element `images:` array in order.
- [ ] Running the same command a second time replaces the prior 11 objects (no orphan `pozachurince_N` or stale `meta.yaml` lingering from a longer prior run).
- [ ] Running with `--name churince2 --url <different share>` produces a second, independent folder with its own `meta.yaml`; the `pozachurince/meta.yaml` is untouched.
- [ ] Failure scenarios surface cleanly: bad bucket creds → exit 1 with `AccessDenied`; invalid share URL → exit 1 with the scrape error; 0 images found → exit 2 with `LightroomScrapeEmptyError`.

---

## Testing Strategy

### Unit Tests
None added for this plan — the modules are short, the side effects (S3, headless browser) are exactly what we'd be mocking, and the manual smoke run against the live URL is the real test. If the script is reused often enough to warrant unit tests later, `transform-image.ts` and `index-yaml.ts` are the easiest to cover (pure-ish functions).

### Manual Smoke Steps
1. `npm install` and confirm `tsx --version` resolves.
2. Add AWS creds to `.env`.
3. `npm run scrape:lightroom -- --url <example share> --name test --limit 3 --dry-run` → expect 3 URLs logged.
4. Same command without `--dry-run` → expect 7 objects in `test/` (3 `.jpg` + 3 `.webp` + `meta.yaml`).
5. Re‑run with `--name test --limit 1` → expect 3 objects (1 `.jpg` + 1 `.webp` + refreshed `meta.yaml` showing `count: 1`); older `test_2/3.{jpg,webp}` are gone.
6. `npm run scrape:lightroom -- --url https://lightroom.adobe.com/shares/754b842aba4a4621bfc22a3f601beff6 --name pozachurince` → expect the full gallery uploaded (count matches what's visible on the share page).
7. `npm run build` → succeeds; no `sharp`/`aws-sdk` complaints.

## Performance Considerations

- **Concurrency**: 5 parallel image pipelines is the default. Each pipeline does one HTTP fetch + one `sharp` encode + two S3 PUTs. With ~500KB JPEGs and ~150KB WebP variants on a residential connection, this works out to roughly 3–6 seconds per image on the critical path, so a 50‑image gallery should land in 2–3 minutes wall‑clock.
- **Chromium memory**: Playwright launches one Chromium instance per run; the script `await browser.close()` in the `finally` block prevents leaks across CLI invocations.
- **`sharp` cold start**: trivial on local Node (no Lambda Layer concerns since this is CLI only).
- **No Vercel implications.** Nothing in `scripts/` is imported by anything under `app/`, `components/`, `slices/`, `lib/`, `hooks/`, `utils/`, or `animations/`. `next build` will not see these files.

## Migration Notes

None — there is no prior scraping pipeline to migrate from. The `index.yaml` file is created on the first run.

## References

- Research doc: `thoughts/shared/research/2026-05-19-map-drawer-image-pipeline.md`
- Project context: `CONTEXT.md`, esp. the "Webflow CMS integration" section.
- Existing dev‑only‑in‑prod precedent: `app/api/tilesets/route.ts:58-157` (POST handler that 403s when `NODE_ENV === "production"`).
- Existing Webflow URL normalization that handles `lightroom.adobe.com` hosts: `lib/webflow.ts:124-276`.
- Existing `geoml-fused` bucket usage (read‑only, for 3D tilesets): `public/tilesets.json`.
