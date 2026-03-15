# CONTEXT-NAT-7 — Add Map & Overview section to landing page

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-7 only. Do not touch anything outside this scope.

---

## What to build

A new full-viewport section on the homepage — the **2nd slice in the scroll order** — with a 50/50 split layout:

- **Left 50%:** Interactive Mapbox flat map (no Three.js, no 3D tiles) showing article location markers
- **Right 50%:** Black background with a text block that reveals **word by word, scrubbed to scroll position** via GSAP ScrollTrigger

The section is scroll-triggered: as the user scrolls through it, text progressively reveals. The map is interactive (pan, zoom, marker clicks) at all times.

---

## Files to create

```
slices/MapOverview/
├── index.tsx        # The slice component
├── model.json       # Prismic slice schema
└── mocks.json       # Prismic mock data for slice simulator
```

Register the new slice in `slices/index.ts`:
```ts
map_overview: dynamic(() => import('./MapOverview')),
```

Do **not** create a separate map client component unless the slice becomes too large — keep it in one file initially.

---

## Prismic slice schema (`model.json`)

Minimum fields needed on the slice:
- `heading` — Rich text (title for the right panel)
- `body` — Rich text (paragraph copy for the right panel)
- `cta_label` — Text (button label, e.g. "Explore the map")
- `cta_link` — Link (points to `/map`)

Use the existing `model.json` files in other slices as reference for structure. Do not add fields that aren't listed above without checking with PG.

---

## Data flow

Articles are fetched server-side in `app/[lang]/[[...slug]]/page.tsx` for the HOME document type. The slice will need article location data to render markers. That said, so the site loads without waiting for n+1, load an empty map first with a red pin at 26.9842547,-102.0857609. 

**Pattern to follow — how the full map does it:**
- `app/[lang]/map/page.tsx` fetches `article_post` documents and passes them to `Map3DClient` as `articles` prop
- `utils/articleToLocation.ts` → `articlesToLocations(articles, lang)` converts them to `LocationData[]`

**For this slice**, the same article fetch needs to happen at the homepage level and be passed down via `SliceZone` context, OR fetched inside the slice component itself using `createClient()`.

Recommended approach: fetch inside the slice using `createClient()` — keeps the slice self-contained and avoids modifying the homepage page.tsx data flow.

```ts
// Inside MapOverview/index.tsx (server component or via useEffect)
const client = createClient();
const articles = await client.getAllByType("article_post", {
    lang: fullLocale,
    orderings: { field: "my.article_post.idx", direction: "asc" },
});
const locations = articlesToLocations(articles, lang);
```

---

## Map implementation

**Do not use `Map3DClient` or `ThreejsSceneLayer`.** Build a minimal Mapbox map for this slice only.

Reuse these existing components directly:
- `components/map/MapMarkers.tsx` — drop in as-is, accepts `map`, `articles: LocationData[]`, `selectedLocation`, `onMarkerClick`
- `components/map/types.tsx` — `LocationData` type
- `utils/articleToLocation.ts` — `articlesToLocations()`

Mapbox initialisation pattern (copy the minimal version from `Map3DClient.tsx` lines ~1–80, not the full file):
- Set `mapboxgl.accessToken` from `process.env.NEXT_PUBLIC_MAPBOX_TOKEN`
- Use `useRef<mapboxgl.Map | null>` + initialise in `useEffect`
- Default center/zoom should frame Cuatro Ciénegas — use the same initial coordinates as `Map3DClient`
- Style: `mapbox://styles/mapbox/dark-v11` or the same style used in `Map3DClient`
- Disable `scrollZoom` — the page scroll must not fight the map zoom. User must click into the map to zoom.
- Add `mapboxgl.NavigationControl` for pan/zoom buttons

Marker click: on click, navigate to the article URL (`location.url`) using Next.js router.

```ts
// TODO NAT-7-3D: once flat map is stable, introduce ThreejsSceneLayer
// for the photogrammetry 3D tileset. Reference Map3DClient.tsx for
// ThreejsSceneLayer initialisation and clipping box setup.
```

---

## Text animation (right panel)

**Smooth line-by-line reveal scrubbed to scroll position.**

This implements the "Smooth Text Reveal on Scroll" technique (reference: https://www.youtube.com/watch?v=Eb_AZQiXZmw).

The visual effect: each line of text slides upward from behind an invisible mask, as if emerging from below a clipping edge. This is achieved by:
1. Splitting text into **lines** (not words)
2. Wrapping each line in an `overflow: hidden` container — this is the mask
3. Animating each line's **`y` position** from `"100%"` (fully below the mask) to `"0%"` (fully visible)

**Why not opacity-only:** A pure opacity fade is flat. The `y` + `overflow: hidden` technique gives a physical "reveal from below" feel that reads as deliberate and editorial, matching the NatGeo tone.

Do NOT use `AnimatedText.tsx` (it is a one-shot trigger on enter, not scrubbed).

### Step-by-step implementation

**1. Split text into lines and build overflow wrappers:**
```ts
const split = new SplitText(textRef.current, { type: "lines" });

// Wrap each line in an overflow:hidden container — this is the mask
split.lines.forEach((line) => {
    const wrapper = document.createElement("div");
    wrapper.style.overflow = "hidden";
    line.parentNode!.insertBefore(wrapper, line);
    wrapper.appendChild(line);
});
```

**Why manual wrapping:** GSAP's `linesClass` adds a class to the line element itself, not a parent wrapper. For the mask to work, `overflow: hidden` must be on the *parent* of the animated element. Manual DOM insertion is the correct approach here.

**2. Set initial state and animate with ScrollTrigger scrub:**
```ts
gsap.set(split.lines, { y: "100%" });

const tl = gsap.timeline({
    scrollTrigger: {
        trigger: containerRef.current,
        start: "top 75%",
        end: "bottom 25%",
        scrub: 1,
    },
});

tl.to(split.lines, {
    y: "0%",
    stagger: 0.08,
    ease: "none",
});
```

**3. Full `useGSAP` block with cleanup:**
```ts
useGSAP(() => {
    if (!textRef.current || !containerRef.current) return;

    const split = new SplitText(textRef.current, { type: "lines" });

    // Build overflow:hidden wrappers so y-translate is masked per line
    split.lines.forEach((line) => {
        const wrapper = document.createElement("div");
        wrapper.style.overflow = "hidden";
        line.parentNode!.insertBefore(wrapper, line);
        wrapper.appendChild(line);
    });

    gsap.set(split.lines, { y: "100%" });

    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: containerRef.current,
            start: "top 75%",
            end: "bottom 25%",
            scrub: 1,
        },
    });

    tl.to(split.lines, {
        y: "0%",
        stagger: 0.08,
        ease: "none",
    });

    return () => {
        tl.kill();
        split.revert();
    };
}, { scope: containerRef });
```

**4. Register plugins at the top of the file:**
```ts
if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, SplitText);
```

### Tuning notes

| Parameter | Default | Notes |
|---|---|---|
| `start` | `"top 75%"` | When top of section hits 75% of viewport — adjust if section is tall |
| `end` | `"bottom 25%"` | Full reveal completes before section exits viewport |
| `scrub` | `1` | Lag of 1s behind scroll finger — feels smooth, not snappy |
| `stagger` | `0.08` | 80ms between lines; increase for more dramatic cascade |
| `ease` | `"none"` | Linear is correct for scrubbed animations; easing feels wrong when scrubbing |

### What to animate

Apply the animation to **both** the `heading` and `body` rich text elements. Use separate `SplitText` instances per element. The heading lines should fully reveal before the body lines begin — achieve this by offsetting their scroll trigger `start` values:

```ts
// heading reveals first (earlier start)
scrollTrigger: { start: "top 80%", end: "center 30%", scrub: 1 }

// body reveals second (later start)
scrollTrigger: { start: "top 50%", end: "bottom 20%", scrub: 1 }
```

---

## Layout

```
<section> // full viewport height, flex row
  <div class="w-1/2 h-screen sticky top-0">   // LEFT: map
    // Mapbox container div, full height
    // MapMarkers rendered inside (returns null, side-effects only)
  </div>
  <div class="w-1/2 bg-black text-white flex flex-col justify-center px-16 py-24">  // RIGHT: text
    // heading (text-heading utility class from globals.css)
    // body paragraph (text-body utility class)
    // CTA button → links to /map
  </div>
</section>
```

- Use `sticky top-0` on the left panel so the map stays fixed while the right panel scrolls
- Use theme tokens from `globals.css` — `text-heading`, `text-body`, `--color-turquoise` for accent, `--color-white` for text
- Do **not** hardcode font sizes or colors inline — reference CSS variables

---

## What NOT to touch

- `Map3DClient.tsx` — do not import or modify
- `app/[lang]/map/page.tsx` — do not modify
- `app/[lang]/[[...slug]]/page.tsx` — only add slice to `SliceZone` registry, nothing else
- `animations/SmoothScrolling.tsx` — do not modify
- `customtypes/` — add the new slice type to Prismic via Slice Machine UI (`npm run slicemachine`), not by editing JSON directly

---

## Done looks like

- [ ] New `MapOverview` slice renders on the homepage as the 2nd section
- [ ] Left panel: Mapbox flat map, article markers visible, interactive (pan/zoom/click)
- [ ] Marker click navigates to the correct article URL
- [ ] Right panel: text reveals word by word as user scrolls through the section
- [ ] Map scroll zoom disabled — page scroll is not hijacked
- [ ] Uses `text-heading` / `text-body` utility classes, no hardcoded font sizes
- [ ] Mapbox token read from `process.env.NEXT_PUBLIC_MAPBOX_TOKEN` (not hardcoded)
- [ ] Slice registered in `slices/index.ts` and visible in Slice Machine
- [ ] No console errors from Mapbox, GSAP, or ScrollTrigger
- [ ] Does not regress `/map` route or `Sequence` slice above it
