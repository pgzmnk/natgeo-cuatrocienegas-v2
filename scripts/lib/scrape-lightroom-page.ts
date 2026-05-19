import { chromium, type Browser, type Page } from '@playwright/test';

const DEBUG = process.env.LIGHTROOM_DEBUG === '1';
const dbg = (...args: unknown[]): void => {
    if (DEBUG) console.error('[scrape:debug]', ...args);
};

export interface ScrapedGallery {
    title: string;
    description: string;
    sourceUrl: string;
    images: { url: string; alt: string | null }[];
}

export class LightroomScrapeEmptyError extends Error {
    constructor(url: string) {
        super(`No images found at ${url}`);
        this.name = 'LightroomScrapeEmptyError';
    }
}

interface CapturedRendition {
    assetKey: string;
    url: string;
    bytes: number; // response Content-Length; we pick the largest per asset.
}

function isAdobeHost(host: string): boolean {
    return /(\.|^)adobe\.(com|io)$/i.test(host);
}

// Lightroom CDN paths look like:
//   /v2c/spaces/{spaceId}/assets/{assetId}/revisions/{revisionId}/renditions/{renditionId}
// The asset id is a hex token; the rendition id is *also* a hex hash (not a
// pixel size), so we can't tell sizes from the URL — we use Content-Length
// from the response instead.
function extractAssetKey(url: string): string | null {
    const m = url.match(/\/assets\/([a-f0-9]{16,}|[a-f0-9-]{20,})\//i);
    return m ? m[1].toLowerCase() : null;
}

async function clickThroughThumbnails(page: Page, maxClicks: number): Promise<string[]> {
    // Lightroom's grid is virtualized — off-screen rows get unmounted from the
    // DOM. We reset to the top, then loop: query visible thumbs, click one,
    // dismiss the lightbox, repeat. When no unclicked thumbs are visible, scroll
    // down to reveal more.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);

    const attempted = new Set<string>();
    const successOrder: string[] = [];
    let scrollStuck = 0;
    let lastY = -1;

    while (successOrder.length < maxClicks) {
        // Look for asset keys in BOTH <img src> AND CSS background-image —
        // Lightroom uses background-image on tile divs for the grid view.
        const candidates: { key: string; via: 'img' | 'bg' }[] = await page.evaluate(() => {
            const found = new Map<string, 'img' | 'bg'>();
            const keyOf = (s: string): string | null => {
                const m = s.match(/\/assets\/([a-f0-9]{16,})\//i);
                return m ? m[1].toLowerCase() : null;
            };
            for (const img of Array.from(document.querySelectorAll('img'))) {
                const k = keyOf(img.getAttribute('src') ?? '');
                if (k && !found.has(k)) found.set(k, 'img');
            }
            for (const el of Array.from(document.querySelectorAll<HTMLElement>('*'))) {
                const bg = getComputedStyle(el).backgroundImage;
                if (!bg || bg === 'none') continue;
                const u = bg.match(/url\(["']?([^"')]+)["']?\)/);
                if (!u) continue;
                const k = keyOf(u[1]);
                if (k && !found.has(k)) found.set(k, 'bg');
            }
            return Array.from(found.entries()).map(([key, via]) => ({ key, via }));
        });

        const imgCount = candidates.filter((c) => c.via === 'img').length;
        const bgCount = candidates.filter((c) => c.via === 'bg').length;
        dbg(
            'visible candidates:',
            candidates.length,
            `(img:${imgCount} bg:${bgCount})`,
            'successful clicks so far:',
            successOrder.length,
        );

        let didSomething = false;
        for (const { key, via } of candidates) {
            if (attempted.has(key)) continue;
            attempted.add(key);
            try {
                // Find + click the element from inside the page; clicking the
                // closest interactive ancestor is more reliable than the raw
                // <img>/<div> (Lightroom binds click handlers higher up).
                const clicked: boolean = await page.evaluate(
                    ({ targetKey, mode }) => {
                        const keyOf = (s: string): string | null => {
                            const m = s.match(/\/assets\/([a-f0-9]{16,})\//i);
                            return m ? m[1].toLowerCase() : null;
                        };
                        const tryClick = (el: HTMLElement): boolean => {
                            const handler =
                                el.closest<HTMLElement>(
                                    'a, button, [role="link"], [role="button"]',
                                ) ?? el;
                            handler.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
                            handler.click();
                            return true;
                        };
                        if (mode === 'img') {
                            for (const img of Array.from(document.querySelectorAll<HTMLImageElement>('img'))) {
                                if (keyOf(img.getAttribute('src') ?? '') === targetKey) {
                                    return tryClick(img);
                                }
                            }
                        } else {
                            for (const el of Array.from(document.querySelectorAll<HTMLElement>('*'))) {
                                const bg = getComputedStyle(el).backgroundImage;
                                const u = bg.match(/url\(["']?([^"')]+)["']?\)/);
                                if (u && keyOf(u[1]) === targetKey) {
                                    return tryClick(el);
                                }
                            }
                        }
                        return false;
                    },
                    { targetKey: key, mode: via },
                );

                if (clicked) {
                    dbg('clicked', key.slice(0, 8), `(via ${via})`);
                    await page.waitForTimeout(1800);
                    await page.keyboard.press('Escape');
                    await page.waitForTimeout(400);
                    successOrder.push(key);
                    didSomething = true;
                    if (successOrder.length >= maxClicks) return successOrder;
                    break;
                } else {
                    dbg('CLICK FAIL', key.slice(0, 8), 'not found at click time');
                }
            } catch (err) {
                dbg('CLICK FAIL', key.slice(0, 8), err instanceof Error ? err.message.slice(0, 60) : err);
            }
        }

        if (!didSomething) {
            const y = await page.evaluate(() => {
                window.scrollBy(0, 800);
                return window.scrollY;
            });
            if (y === lastY) {
                scrollStuck += 1;
                if (scrollStuck >= 3) {
                    dbg('scroll exhausted; stopping click loop');
                    return successOrder;
                }
            } else {
                scrollStuck = 0;
                lastY = y;
            }
            await page.waitForTimeout(500);
        }
    }
    return successOrder;
}

async function autoScroll(
    page: Page,
    opts: { stepPx: number; pauseMs: number; maxStableIterations: number },
): Promise<void> {
    let lastHeight = 0;
    let stable = 0;
    while (stable < opts.maxStableIterations) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        if (height === lastHeight) {
            stable += 1;
        } else {
            stable = 0;
            lastHeight = height;
        }
        await page.evaluate((stepPx) => window.scrollBy(0, stepPx), opts.stepPx);
        await page.waitForTimeout(opts.pauseMs);
    }
}

export async function scrapeLightroomGallery(
    shareUrl: string,
    opts: { limit?: number; timeoutMs?: number } = {},
): Promise<ScrapedGallery> {
    const limit = opts.limit ?? Number.POSITIVE_INFINITY;
    const timeoutMs = opts.timeoutMs ?? 60_000;

    const captured = new Map<string, CapturedRendition>();
    const browser: Browser = await chromium.launch({ headless: true });

    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });

        // tsx (esbuild keepNames) wraps named arrow functions with `__name(...)`.
        // When page.evaluate(fn) ships fn.toString() to the browser, the browser
        // has no `__name` defined and throws. Inject a no-op shim per page.
        // Passing the script as a string avoids esbuild touching it.
        await ctx.addInitScript('globalThis.__name = globalThis.__name || ((fn) => fn);');

        const page = await ctx.newPage();

        page.on('response', (response) => {
            try {
                const url = response.url();
                const u = new URL(url);
                if (!isAdobeHost(u.hostname)) return;
                const ct = response.headers()['content-type'] ?? '';
                if (!ct.startsWith('image/')) return;
                const key = extractAssetKey(url);
                if (!key) return;
                const cl = parseInt(response.headers()['content-length'] ?? '0', 10) || 0;
                const existing = captured.get(key);
                if (!existing || cl > existing.bytes) {
                    captured.set(key, { assetKey: key, url, bytes: cl });
                    dbg('captured', cl, 'bytes', key.slice(0, 8), url.slice(-50));
                }
            } catch {
                // ignore malformed URLs / response inspection errors
            }
        });

        await page.goto(shareUrl, { waitUntil: 'networkidle', timeout: timeoutMs });
        await autoScroll(page, { stepPx: 800, pauseMs: 250, maxStableIterations: 3 });

        // Lightroom only loads the larger rendition when an image is opened in
        // the lightbox — the grid request is a thumbnail. Click through each
        // thumbnail in DOM order; the response interceptor above will record
        // the larger fetch, and "largest bytes per asset" picks the right URL.
        // The click loop returns the asset-key order so we don't have to rely
        // on the end-of-scrape DOM (which a virtualized grid leaves nearly empty).
        const clickedOrder = await clickThroughThumbnails(
            page,
            Number.isFinite(limit) ? (limit as number) : 500,
        );
        dbg('click loop returned', clickedOrder.length, 'asset keys');

        const meta = await page.evaluate(() => {
            const metaContent = (sel: string): string =>
                document.querySelector(sel)?.getAttribute('content') ?? '';
            const title = metaContent('meta[property="og:title"]') || document.title || '';
            const description =
                metaContent('meta[property="og:description"]') ||
                metaContent('meta[name="description"]') ||
                '';
            return { title, description };
        });

        const ordered: { url: string; alt: string | null }[] = [];
        for (const key of clickedOrder) {
            const best = captured.get(key);
            if (best) {
                ordered.push({ url: best.url, alt: null });
                if (ordered.length >= limit) break;
            }
        }

        // Fallback: if click-through didn't produce anything (selectors changed
        // entirely, all clicks failed), use captured renditions in arbitrary
        // order. Better than throwing.
        if (ordered.length === 0 && captured.size > 0) {
            for (const c of captured.values()) {
                ordered.push({ url: c.url, alt: null });
                if (ordered.length >= limit) break;
            }
        }

        if (ordered.length === 0) {
            throw new LightroomScrapeEmptyError(shareUrl);
        }

        return {
            title: meta.title.trim(),
            description: meta.description.trim(),
            sourceUrl: shareUrl,
            images: ordered,
        };
    } finally {
        await browser.close();
    }
}
