Analyze the codebase (or a specific file/directory if provided as $ARGUMENTS) for performance issues across four categories. Be specific — cite file paths and line numbers for every finding.

## 1. Database & API Query Issues
- N+1 query patterns (fetching in loops)
- Missing pagination on large data fetches
- Over-fetching (selecting more fields than needed)
- Redundant or duplicate requests for the same data
- Lack of request deduplication or batching

## 2. Algorithm & Computational Efficiency
- O(n²) or worse loops that could be flattened (e.g., nested `.find()`, `.filter()`, `.map()` inside loops)
- Linear searches on data that should be indexed (array → Map/Set)
- Expensive calculations inside render functions or tight loops
- Unnecessary re-sorting or re-filtering already-sorted data
- Regex compiled on every call instead of once

## 3. Memory Management
- Large objects or arrays held in module scope that could be lazily initialized
- Event listeners or subscriptions added without cleanup (missing `removeEventListener`, `useEffect` return, or `unsubscribe`)
- Closures retaining large references unnecessarily
- Accumulating data in state/refs without eviction (unbounded caches)
- Unnecessary deep clones where a shallow copy or mutation suffices

## 4. Caching Opportunities
- Repeated pure function calls with the same inputs (candidates for `useMemo`, `memo`, or a module-level cache)
- API responses fetched on every render or navigation that could be cached (SWR, React Query, Next.js `fetch` cache directives)
- Static data recomputed at runtime that could be precomputed at build time
- Missing HTTP cache headers on API routes
- Images or assets fetched without CDN caching or `next/image` optimization

---

For each finding, output:

**[Category]** `path/to/file.ts:line` — one-sentence description of the issue
Recommendation: concrete fix with a short code snippet if helpful.

After all findings, provide a **Priority Summary** table:

| Priority | Finding | Estimated Impact |
|----------|---------|-----------------|
| High     | ...     | ...             |
| Medium   | ...     | ...             |
| Low      | ...     | ...             |
