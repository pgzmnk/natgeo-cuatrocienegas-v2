export async function concurrentMap<T, R>(
    items: T[],
    limit: number,
    fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let nextIndex = 0;
    let aborted = false;

    async function worker(): Promise<void> {
        while (!aborted) {
            const i = nextIndex;
            nextIndex += 1;
            if (i >= items.length) return;
            try {
                results[i] = await fn(items[i], i);
            } catch (err) {
                aborted = true;
                throw err;
            }
        }
    }

    const n = Math.max(1, Math.min(limit, items.length || 1));
    const workers: Promise<void>[] = [];
    for (let k = 0; k < n; k += 1) workers.push(worker());
    await Promise.all(workers);
    return results;
}
