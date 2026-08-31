"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ThreejsSceneLayer, Tileset } from "mapbox-3d-tiles";
import * as THREE from "three";
import MapMarkers from "./MapMarkers";
import { LandingPanelContent } from "./LandingPanel";
import ArticleDrawer from "./ArticleDrawer";
import Pegman, { PegmanRef } from "./Pegman";
import MarkerTooltip from "./MarkerTooltip";
import type { LocationData } from "./types";
import type { ArticlePostDocument } from "@/prismicio-types";
import type { ImageField } from "@prismicio/client";
import { SimpleLocale } from "@/i18n";
import { articlesToLocations } from "@/utils/articleToLocation";

const MAPBOX_TOKEN = "pk.eyJ1IjoicGxpbmlvZnVzZWQiLCJhIjoiY21naWhicG5vMDk4ZTJtcHA2dndsaW15OSJ9.OEnAWz7s9lC1vvMVs6ij6A";

interface TilesetConfig {
    id: string;
    url: string;
    positionz: number;
    startZ?: number;
    /**
     * Slug used to associate this tileset with an article.
     * We match this against Prismic article UID (after normalization).
     */
    slug?: string;
    clipY?: number; // % of height to keep (50 = bottom half, 100 = no clip)
    clipYawDeg?: number; // rotation (degrees) of clipping volume around world Z
    hide?: boolean;
    clip?: GeoJSON.Feature<GeoJSON.Polygon> | false | null;
}

// Normalized clipping box (0 = min bound, 1 = max bound)
type ClippingBox = {
    xMin: number; xMax: number;
    yMin: number; yMax: number;
    zMin: number; zMax: number;
};

const FULL_BOX: ClippingBox = { xMin: 0, xMax: 1, yMin: 0, yMax: 1, zMin: 0, zMax: 1 };

function normalizeTilesetKey(value: string): string {
    // Normalize for matching between article UID/name/title and tileset ids/slugs.
    // Keep alphanumerics, '-' and '_' since tilesets.json uses both.
    return (value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
}

type ClippingTilesetEntry = {
    id: string;
    group: THREE.Object3D;
    bounds: THREE.Box3 | null;
    /**
     * Normalized slug used for article <-> tileset mapping.
     * Derived from TilesetConfig.slug (preferred) or TilesetConfig.id.
     */
    slugKey?: string;
};

function getTilesetIdsForSelectedLocation(
    selectedLocation: LocationData | null,
    tilesets: ClippingTilesetEntry[]
): string[] {
    if (!selectedLocation) return [];
    if (!tilesets.length) return [];

    const uidKey = selectedLocation.uid ? normalizeTilesetKey(selectedLocation.uid) : "";

    const matched: string[] = [];

    if (uidKey) {
        for (const t of tilesets) {
            if (t.slugKey && t.slugKey === uidKey) {
                matched.push(t.id);
            }
        }
    }

    // Fallback: keep prior fuzzy behaviour using name/title against tileset ids,
    // in case some tilesets don't yet have a slug configured.
    if (!matched.length) {
        const candidates = [
            selectedLocation.uid,
            selectedLocation.name,
            selectedLocation.title,
        ]
            .filter((v): v is string => !!v)
            .map(normalizeTilesetKey)
            .filter(Boolean);

        if (!candidates.length) return [];

        const idLookup = new Map<string, string>();
        for (const t of tilesets) {
            const base = normalizeTilesetKey(t.id);
            idLookup.set(base, t.id);
            idLookup.set(base.replace(/_/g, "-"), t.id);
            idLookup.set(base.replace(/-/g, "_"), t.id);
        }

        for (const c of candidates) {
            const direct = idLookup.get(c);
            if (direct && !matched.includes(direct)) matched.push(direct);
            const dash = idLookup.get(c.replace(/_/g, "-"));
            if (dash && !matched.includes(dash)) matched.push(dash);
            const underscore = idLookup.get(c.replace(/-/g, "_"));
            if (underscore && !matched.includes(underscore)) matched.push(underscore);
        }
    }

    return matched;
}

/**
 * Get visible tileset IDs based on the showAll query parameter.
 * When showAll=1 is active, return all tilesets where hide !== true.
 * Otherwise, return only tilesets for the selected location.
 */
function getVisibleTilesetIds(
    showAll: boolean,
    selectedLocation: LocationData | null,
    tilesets: ClippingTilesetEntry[]
): string[] {
    if (showAll) {
        // Show all tilesets that are not explicitly hidden
        return tilesets.map((t) => t.id);
    }
    // Fall back to location-based visibility
    return getTilesetIdsForSelectedLocation(selectedLocation, tilesets);
}

// Compute world-space bounding box for all meshes in a group
function computeWorldBounds(root: THREE.Object3D): THREE.Box3 | null {
    const bounds = new THREE.Box3();
    let hasMeshes = false;

    root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.geometry) {
            // Ensure geometry has bounding box
            if (!obj.geometry.boundingBox) {
                obj.geometry.computeBoundingBox();
            }
            if (obj.geometry.boundingBox) {
                const worldBox = obj.geometry.boundingBox.clone();
                worldBox.applyMatrix4(obj.matrixWorld);
                bounds.union(worldBox);
                hasMeshes = true;
            }
        }
    });

    return hasMeshes && !bounds.isEmpty() ? bounds : null;
}

// Create Three.js clipping planes from normalized ClippingBox
// Note: Three.js removes geometry on the NEGATIVE side of each plane
function createClippingPlanesFromBox(box: ClippingBox, bounds: THREE.Box3, yawDeg: number = 0): THREE.Plane[] {
    // Oriented (yaw-rotated) box clipping.
    // We define an orthonormal frame (u,v,w) where w is world +Z and (u,v) are world XY rotated by yaw.
    // We then compute min/max projections of the tileset bounds onto each axis and place planes at
    // interpolated positions based on the normalized box.
    const yawRad = (Number.isFinite(yawDeg) ? yawDeg : 0) * (Math.PI / 180);
    const cos = Math.cos(yawRad);
    const sin = Math.sin(yawRad);

    const u = new THREE.Vector3(cos, sin, 0); // rotated +X
    const v = new THREE.Vector3(-sin, cos, 0); // rotated +Y
    const w = new THREE.Vector3(0, 0, 1);

    const min = bounds.min;
    const max = bounds.max;

    const corners: THREE.Vector3[] = [
        new THREE.Vector3(min.x, min.y, min.z),
        new THREE.Vector3(min.x, min.y, max.z),
        new THREE.Vector3(min.x, max.y, min.z),
        new THREE.Vector3(min.x, max.y, max.z),
        new THREE.Vector3(max.x, min.y, min.z),
        new THREE.Vector3(max.x, min.y, max.z),
        new THREE.Vector3(max.x, max.y, min.z),
        new THREE.Vector3(max.x, max.y, max.z),
    ];

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    let minW = Infinity;
    let maxW = -Infinity;

    for (const p of corners) {
        const du = u.dot(p);
        const dv = v.dot(p);
        const dw = w.dot(p);

        if (du < minU) minU = du;
        if (du > maxU) maxU = du;
        if (dv < minV) minV = dv;
        if (dv > maxV) maxV = dv;
        if (dw < minW) minW = dw;
        if (dw > maxW) maxW = dw;
    }

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const uMinW = lerp(minU, maxU, box.xMin);
    const uMaxW = lerp(minU, maxU, box.xMax);
    const vMinW = lerp(minV, maxV, box.yMin);
    const vMaxW = lerp(minV, maxV, box.yMax);
    const wMinW = lerp(minW, maxW, box.zMin);
    const wMaxW = lerp(minW, maxW, box.zMax);

    const planes: THREE.Plane[] = [];

    // For a plane n·p + c = 0, three.js removes geometry on the NEGATIVE side.
    // Min side: remove (axisDot < minDot) => plane normal +axis, constant = -minDot
    // Max side: remove (axisDot > maxDot) => plane normal -axis, constant = +maxDot
    if (box.xMin > 0) planes.push(new THREE.Plane(u.clone(), -uMinW));
    if (box.xMax < 1) planes.push(new THREE.Plane(u.clone().multiplyScalar(-1), uMaxW));
    if (box.yMin > 0) planes.push(new THREE.Plane(v.clone(), -vMinW));
    if (box.yMax < 1) planes.push(new THREE.Plane(v.clone().multiplyScalar(-1), vMaxW));
    if (box.zMin > 0) planes.push(new THREE.Plane(w.clone(), -wMinW));
    if (box.zMax < 1) planes.push(new THREE.Plane(w.clone().multiplyScalar(-1), wMaxW));

    return planes;
}

// Apply clipping planes to all materials in a group
function applyAxisAlignedClipping(group: THREE.Object3D, planes: THREE.Plane[], enable: boolean = true) {
    group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => {
                material.clippingPlanes = enable ? planes : [];
                material.clipIntersection = false;
                material.needsUpdate = true;
            });
        }
    });
}

// Define bounds for Cuatro Ciénegas area
const bounds: mapboxgl.LngLatBoundsLike = [
    [-102.25, 26.75], // Southwest coordinates
    [-101.95, 27.10], // Northeast coordinates
];

// Default camera position
const DEFAULT_VIEW = {
    center: [-102.11352283343908, 26.903597259473884] as [number, number],
    zoom: 12,
    pitch: 55,
    bearing: 0,
};

// Function to add 3D tiles layers from tilesets.json
async function add3DTilesLayers(
    mapInstance: mapboxgl.Map,
    isDebugMode: boolean,
    showAll: boolean,
    clippingDataRef: React.MutableRefObject<{
        tilesets: ClippingTilesetEntry[];
        renderer: THREE.WebGLRenderer | null;
    }>,
    clippingStateRef: React.MutableRefObject<{ enabled: boolean; boxesById: Record<string, ClippingBox>; yawDegById: Record<string, number> }>,
    selectedLocationRef: React.MutableRefObject<LocationData | null>,
    onReady: (tilesets: ClippingTilesetEntry[]) => void
) {
    try {
        const response = await fetch('/tilesets.json');
        const tilesets: TilesetConfig[] = await response.json();

        // Create a single scene for all tilesets
        const scene = new ThreejsSceneLayer({
            id: "3d-tiles-scene",
            refCenter: DEFAULT_VIEW.center,
        });

        mapInstance.addLayer(scene);

        // Track all tileset groups for per-tileset axis-aligned clipping
        const tilesetsLocal: ClippingTilesetEntry[] = [];
        const tilesetObjects: Array<{ id: string; tileset: Tileset }> = [];

        // Enable local clipping on the WebGL renderer after the layer is added
        // This is required for THREE.js clipping planes to work
        mapInstance.once('render', () => {
            const webGLRenderer = scene.getWebGLRenderer();
            if (webGLRenderer) {
                webGLRenderer.localClippingEnabled = true;
                clippingDataRef.current.renderer = webGLRenderer;
                if (isDebugMode) console.log('[Clipping] Renderer ready');
            }
        });

        const displayParams = {
            errorTarget: 0,
            maxDepth: 25,
            displayActiveTiles: false,
            autoDisableRendererCulling: true,
            optimizeRaycast: true,
        };

        const debugParams = {
            enableDebug: true,
            displayBoxBounds: true,
            displaySphereBounds: true,
            displayRegionBounds: true,
            colorMode: 0,
        };

        // Loop through tilesets and add each one
        for (const config of tilesets) {
            if (config.hide) continue;

            const tileset = scene.addTileset({
                id: config.id,
                url: config.url,
                onLoadTileset: (loadedTileset: Tileset) => {
                    if (loadedTileset.group) {
                        loadedTileset.group.position.z += config.positionz;

                        const existing = tilesetsLocal.find((t) => t.id === config.id);
                        if (!existing) {
                            tilesetsLocal.push({
                                id: config.id,
                                group: loadedTileset.group,
                                bounds: null,
                                slugKey: config.slug ? normalizeTilesetKey(config.slug) : normalizeTilesetKey(config.id),
                            });
                        }
                        if (isDebugMode) console.log(`[Clipping] Tileset loaded: ${config.id}`);

                        // Apply clipping to newly loaded models for this tileset (streaming)
                        // This ensures clipping is applied to all LODs as they stream in
                        loadedTileset.tiles?.addEventListener('load-model', (e: { scene: THREE.Object3D }) => {
                            const tilesetEntry = tilesetsLocal.find((t) => t.id === config.id);
                            if (!tilesetEntry) return;

                            // Get current clipping state
                            const currentState = clippingStateRef.current;

                            // Try to get bounds - if not ready, recompute from group
                            let boundsToUse = tilesetEntry.bounds;
                            if (!boundsToUse) {
                                boundsToUse = computeWorldBounds(tilesetEntry.group);
                                if (boundsToUse) {
                                    tilesetEntry.bounds = boundsToUse;
                                }
                            }

                            if (boundsToUse && currentState.enabled) {
                                // Ensure renderer has localClippingEnabled set
                                const { renderer } = clippingDataRef.current;
                                if (renderer) {
                                    renderer.localClippingEnabled = true;
                                }

                                const box = currentState.boxesById[config.id] ?? FULL_BOX;
                                const yaw = currentState.yawDegById[config.id] ?? 0;
                                const planes = createClippingPlanesFromBox(box, boundsToUse, yaw);

                                // Apply clipping to the newly loaded scene (this is a new LOD/model)
                                applyAxisAlignedClipping(e.scene, planes, true);

                                // Also ensure the entire group has clipping applied (covers all meshes in the group)
                                if (tilesetEntry.group) {
                                    applyAxisAlignedClipping(tilesetEntry.group, planes, true);
                                }

                                if (isDebugMode) console.log(`[Clipping] Applied clipping to new LOD for tileset ${config.id}`, {
                                    box,
                                    yaw,
                                    planesCount: planes.length
                                });
                            } else if (!currentState.enabled) {
                                // If clipping is disabled, clear planes from new models
                                applyAxisAlignedClipping(e.scene, [], false);
                            } else {
                                // Bounds not ready yet - will retry when bounds are computed
                                if (isDebugMode) console.log(`[Clipping] Waiting for bounds for tileset ${config.id} before applying clipping to new LOD`);
                            }
                        });
                    }
                },
            });

            tileset.setDisplayParams(displayParams);

            // Store tileset object for clipping
            tilesetObjects.push({ id: config.id, tileset });

            // Only enable debug mode if ?debug=true query param is present
            if (isDebugMode) {
                tileset.setDebugParams(debugParams);
            }
        }

        // Compute bounds per tileset and store data after tilesets are loaded
        setTimeout(() => {
            tilesetsLocal.forEach((t) => {
                t.bounds = computeWorldBounds(t.group);
            });

            const readyCount = tilesetsLocal.filter((t) => t.bounds).length;
            if (isDebugMode) console.log('[Clipping] Per-tileset bounds ready:', {
                tilesetCount: tilesetsLocal.length,
                boundsReadyCount: readyCount,
            });

            // Store data for dynamic clipping (per tileset)
            clippingDataRef.current.tilesets = tilesetsLocal;

            // If clipping was enabled before bounds were ready, apply once now
            if (clippingStateRef.current.enabled) {
                tilesetsLocal.forEach((t) => {
                    if (!t.bounds) return;
                    const box = clippingStateRef.current.boxesById[t.id] ?? FULL_BOX;
                    const yaw = clippingStateRef.current.yawDegById[t.id] ?? 0;
                    const planes = createClippingPlanesFromBox(box, t.bounds, yaw);
                    applyAxisAlignedClipping(t.group, planes, true);
                });
            }

            onReady(tilesetsLocal);
        }, 3000);
    } catch (error) {
        console.error('Failed to load 3D tilesets:', error);
    }
}

// Custom Reset View Control
class ResetViewControl implements mapboxgl.IControl {
    private container: HTMLDivElement | null = null;
    private map: mapboxgl.Map | null = null;
    private onResetCallback: (() => void) | null = null;
    private onClearSelectionCallback: (() => void) | null = null;

    constructor(onReset?: () => void, onClearSelection?: () => void) {
        this.onResetCallback = onReset || null;
        this.onClearSelectionCallback = onClearSelection || null;
    }

    onAdd(map: mapboxgl.Map): HTMLElement {
        this.map = map;
        this.container = document.createElement('div');
        this.container.className = 'mapboxgl-ctrl mapboxgl-ctrl-group';

        const button = document.createElement('button');
        button.type = 'button';
        button.title = 'Reset view';
        button.setAttribute('aria-label', 'Reset view');
        button.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            width: 44px;
            height: 44px;
            cursor: pointer;
            touch-action: manipulation;
            -webkit-tap-highlight-color: transparent;
        `;
        button.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 16 16"><path fill="#333333" stroke="#333333" stroke-width="1" d="M14 8a5.98 5.98 0 0 1-1.759 4.243A5.98 5.98 0 0 1 8 14a6 6 0 0 1-4.243-1.758a6 6 0 0 1-1.285-1.905a.75.75 0 1 1 1.38-.586c.229.537.553 1.019.966 1.43c.412.414.894.738 1.431.967a4.55 4.55 0 0 0 3.503 0a4.5 4.5 0 0 0 1.429-.965A4.5 4.5 0 0 0 12.501 8a4.48 4.48 0 0 0-1.319-3.181a4.5 4.5 0 0 0-1.431-.967a4.55 4.55 0 0 0-3.503 0A4.5 4.5 0 0 0 4.257 5.5h1.992a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 0 1 1.5 0v1.282q.124-.142.259-.275a6 6 0 0 1 1.904-1.285a6.04 6.04 0 0 1 4.673 0a6 6 0 0 1 1.907 1.286A6 6 0 0 1 13.999 8z"/></svg>
        `;

        // Handler function to reset the map
        const handleReset = () => {
            // Remove pegman from map
            this.onResetCallback?.();

            // Clear selected location/marker tooltip
            this.onClearSelectionCallback?.();

            // Reset the map view
            this.map?.flyTo({
                center: DEFAULT_VIEW.center,
                zoom: DEFAULT_VIEW.zoom,
                pitch: DEFAULT_VIEW.pitch,
                bearing: DEFAULT_VIEW.bearing,
                duration: 1000,
            });
        };

        // Add click handler for desktop
        button.addEventListener('click', handleReset);

        // Add touch handlers for mobile
        let touchStartTime = 0;
        button.addEventListener('touchstart', (e) => {
            e.stopPropagation(); // Prevent document-level touch handlers from interfering
            touchStartTime = Date.now();
        }, { passive: true });

        button.addEventListener('touchend', (e) => {
            e.stopPropagation(); // Prevent document-level touch handlers from interfering
            e.preventDefault(); // Prevent click event from firing after touch
            const touchDuration = Date.now() - touchStartTime;
            // Only trigger if it was a quick tap (not a drag)
            if (touchDuration < 300) {
                handleReset();
            }
        }, { passive: false });

        this.container.appendChild(button);
        return this.container;
    }

    onRemove(): void {
        this.container?.remove();
        this.map = null;
    }
}

// Dual-handle range slider component
interface DualRangeSliderProps {
    min: number;
    max: number;
    step: number;
    valueMin: number;
    valueMax: number;
    onChange: (min: number, max: number) => void;
}

const DualRangeSlider: React.FC<DualRangeSliderProps> = ({
    min,
    max,
    step,
    valueMin,
    valueMax,
    onChange,
}) => {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const [isDraggingMin, setIsDraggingMin] = React.useState(false);
    const [isDraggingMax, setIsDraggingMax] = React.useState(false);

    const getValueFromPosition = (clientX: number): number => {
        if (!containerRef.current) return min;
        const rect = containerRef.current.getBoundingClientRect();
        const percent = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return min + percent * (max - min);
    };

    const handleMouseDown = (isMin: boolean) => (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (isMin) {
            setIsDraggingMin(true);
        } else {
            setIsDraggingMax(true);
        }
    };

    React.useEffect(() => {
        if (!isDraggingMin && !isDraggingMax) return;

        const handleMouseMove = (e: MouseEvent) => {
            const newValue = getValueFromPosition(e.clientX);
            const steppedValue = Math.round(newValue / step) * step;
            const clampedValue = Math.max(min, Math.min(max, steppedValue));

            if (isDraggingMin) {
                const newMin = Math.min(clampedValue, valueMax);
                onChange(newMin, valueMax);
            } else if (isDraggingMax) {
                const newMax = Math.max(clampedValue, valueMin);
                onChange(valueMin, newMax);
            }
        };

        const handleMouseUp = () => {
            setIsDraggingMin(false);
            setIsDraggingMax(false);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDraggingMin, isDraggingMax, min, max, step, valueMin, valueMax, onChange]);

    const minPercent = ((valueMin - min) / (max - min)) * 100;
    const maxPercent = ((valueMax - min) / (max - min)) * 100;

    return (
        <div ref={containerRef} className="relative h-8">
            {/* Track background */}
            <div className="absolute top-1/2 left-0 right-0 h-1.5 bg-white/20 rounded-full -translate-y-1/2" />

            {/* Active range highlight */}
            <div
                className="absolute top-1/2 h-1.5 bg-white/60 rounded-full -translate-y-1/2"
                style={{
                    left: `${minPercent}%`,
                    width: `${maxPercent - minPercent}%`,
                }}
            />

            {/* Visual thumb for min - draggable */}
            <div
                className="absolute top-1/2 w-4 h-4 bg-white rounded-full border border-black/30 shadow-sm -translate-y-1/2 -translate-x-1/2 cursor-grab active:cursor-grabbing z-30 hover:scale-110 transition-transform"
                style={{ left: `${minPercent}%` }}
                onMouseDown={handleMouseDown(true)}
            />

            {/* Visual thumb for max - draggable */}
            <div
                className="absolute top-1/2 w-4 h-4 bg-white rounded-full border border-black/30 shadow-sm -translate-y-1/2 -translate-x-1/2 cursor-grab active:cursor-grabbing z-30 hover:scale-110 transition-transform"
                style={{ left: `${maxPercent}%` }}
                onMouseDown={handleMouseDown(false)}
            />
        </div>
    );
};

interface Map3DClientProps {
    articles: ArticlePostDocument[];
    lang: SimpleLocale;
    landingDrawerImage?: ImageField | null;
}

export const Map3DClient: React.FC<Map3DClientProps> = ({ articles, lang, landingDrawerImage }) => {
    const DEFAULT_ARTICLE_START_Z = 19;
    const [isDebugMode] = useState(() =>
        typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('debug') === 'true'
            : false
    );
    // Default to showing all models unless explicitly disabled with ?showAll=0
    const [showAll] = useState(() =>
        typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('showAll') !== '0'
            : true
    );
    // null on both server and client — avoids SSR/hydration mismatch.
    // The initial ?article= URL param is read in a useEffect (after hydration).
    const [articleSlug, setArticleSlug] = useState<string | null>(null);
    const [drawerSize, setDrawerSize] = useState<'inset' | 'full'>('inset');
    const [isGalleryFullscreenOpen, setIsGalleryFullscreenOpen] = useState(false);
    // Landing panel: open by default unless a deep-link article is present on mount
    const [landingPanelOpen, setLandingPanelOpen] = useState(() =>
        typeof window !== 'undefined'
            ? !new URLSearchParams(window.location.search).get('article')
            : true
    );

    const mapContainer = useRef<HTMLDivElement | null>(null);
    const mapControlsWrapperRef = useRef<HTMLDivElement | null>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const pegmanRef = useRef<PegmanRef | null>(null);
    const removePegmanRef = useRef<(() => void) | null>(null);
    const orbitRef = useRef<number | null>(null);
    const orbitAutoStopTimeoutRef = useRef<number | null>(null);
    const orbitPausedRef = useRef(false);
    const isDrawerOpenRef = useRef(false);
    const isGalleryFullscreenOpenRef = useRef(false);
    const preOpenCameraRef = useRef<{
        zoom: number;
        bearing: number;
        pitch: number;
        center: mapboxgl.LngLatLike;
    } | null>(null);
    const prevArticleSlugRef = useRef<string | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
    const [hoveredLocation, setHoveredLocation] = useState<LocationData | null>(null);

    // Clipping control state
    const [clippingEnabled, setClippingEnabled] = useState(true);
    const [tilesetsUi, setTilesetsUi] = useState<Array<{ id: string }>>([]);
    const [selectedTilesetId, setSelectedTilesetId] = useState<string>("");
    const [clipBoxesById, setClipBoxesById] = useState<Record<string, ClippingBox>>({});
    const [clipYawDegById, setClipYawDegById] = useState<Record<string, number>>({});
    const [startZoomByTilesetId, setStartZoomByTilesetId] = useState<Record<string, number>>({});
    const [saveState, setSaveState] = useState<{ status: "idle" | "saving" | "saved" | "error"; message?: string }>({
        status: "idle",
    });
    const clippingDataRef = useRef<{
        tilesets: Array<{ id: string; group: THREE.Object3D; bounds: THREE.Box3 | null }>;
        renderer: THREE.WebGLRenderer | null;
    }>({
        tilesets: [],
        renderer: null,
    });

    const clippingStateRef = useRef<{ enabled: boolean; boxesById: Record<string, ClippingBox>; yawDegById: Record<string, number> }>({
        enabled: true,
        boxesById: {},
        yawDegById: {},
    });

    // Load tilesets.json for selector + initial per-tileset clipBox configs
    // Always load to get clipBox configs, even when not in debug mode
    useEffect(() => {

        let cancelled = false;
        (async () => {
            try {
                const res = await fetch("/tilesets.json", { cache: "no-store" });
                const json = (await res.json()) as unknown;
                if (cancelled) return;

                const rawArray: unknown[] = Array.isArray(json) ? json : [];
                const visible = rawArray.filter((t): t is Record<string, unknown> => {
                    if (!t || typeof t !== "object" || Array.isArray(t)) return false;
                    const rec = t as Record<string, unknown>;
                    return rec.hide !== true;
                });

                const uiList = visible.map((t) => ({ id: String(t.id ?? "") })).filter((t) => t.id);

                const initialBoxes: Record<string, ClippingBox> = {};
                const initialYaw: Record<string, number> = {};
                const initialStartZoom: Record<string, number> = {};
                visible.forEach((t) => {
                    const id = String(t.id ?? "");
                    if (!id) return;

                    const fromFile = t.clipBox as Partial<ClippingBox> | undefined;
                    if (fromFile && typeof fromFile === "object") {
                        initialBoxes[id] = {
                            xMin: Number(fromFile.xMin ?? FULL_BOX.xMin),
                            xMax: Number(fromFile.xMax ?? FULL_BOX.xMax),
                            yMin: Number(fromFile.yMin ?? FULL_BOX.yMin),
                            yMax: Number(fromFile.yMax ?? FULL_BOX.yMax),
                            zMin: Number(fromFile.zMin ?? FULL_BOX.zMin),
                            zMax: Number(fromFile.zMax ?? FULL_BOX.zMax),
                        };
                    } else {
                        initialBoxes[id] = FULL_BOX;
                    }

                    const yawDeg = Number(t.clipYawDeg ?? 0);
                    initialYaw[id] = Number.isFinite(yawDeg) ? yawDeg : 0;

                    const rawStartZ = t.startZ ?? t.startz;
                    const startZ = Number(rawStartZ);
                    if (Number.isFinite(startZ)) {
                        initialStartZoom[id] = startZ;
                    }
                });

                // Only set UI state in debug mode
                if (isDebugMode) {
                    setTilesetsUi(uiList);
                    setSelectedTilesetId((prev) => prev || uiList[0]?.id || "");
                }

                // Always set clipBox configs (needed for clipping even outside debug mode)
                setClipBoxesById(initialBoxes);
                setClipYawDegById(initialYaw);
                setStartZoomByTilesetId(initialStartZoom);
            } catch (e) {
                console.error("[Clipping] Failed to load /tilesets.json", e);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isDebugMode]);

    // Transform articles to location data for the map
    const locations = useMemo(() => {
        return articlesToLocations(articles, lang);
    }, [articles, lang]);

    // Keep isDrawerOpenRef in sync for use inside map event closures
    useEffect(() => {
        isDrawerOpenRef.current = !!articleSlug;
    }, [articleSlug]);

    useEffect(() => {
        isGalleryFullscreenOpenRef.current = isGalleryFullscreenOpen;
    }, [isGalleryFullscreenOpen]);

    const selectedLocationRef = useRef<LocationData | null>(null);
    useEffect(() => {
        selectedLocationRef.current = selectedLocation;
    }, [selectedLocation]);

    // Keep prevArticleSlugRef in sync
    useEffect(() => {
        prevArticleSlugRef.current = articleSlug;
    }, [articleSlug]);

    const applyTilesetVisibility = useCallback((options?: {
        fullscreenOpen?: boolean;
        tilesets?: ClippingTilesetEntry[];
    }) => {
        const tilesets = options?.tilesets ?? clippingDataRef.current.tilesets;
        if (!tilesets.length) return;
        const fullscreenOpen = options?.fullscreenOpen ?? isGalleryFullscreenOpenRef.current;

        if (fullscreenOpen) {
            tilesets.forEach(({ group }) => {
                group.visible = false;
            });
            return;
        }

        const visibleIds = getVisibleTilesetIds(showAll, selectedLocationRef.current, tilesets);
        tilesets.forEach(({ id, group }) => {
            group.visible = visibleIds.includes(id);
        });
    }, [showAll]);

    // Orbit functions
    const clearOrbitAutoStopTimeout = useCallback(() => {
        if (orbitAutoStopTimeoutRef.current) {
            window.clearTimeout(orbitAutoStopTimeoutRef.current);
            orbitAutoStopTimeoutRef.current = null;
        }
    }, []);

    const stopOrbit = useCallback(() => {
        clearOrbitAutoStopTimeout();
        if (orbitRef.current) {
            cancelAnimationFrame(orbitRef.current);
            orbitRef.current = null;
        }
    }, [clearOrbitAutoStopTimeout]);

    const startOrbit = useCallback(() => {
        if (isGalleryFullscreenOpenRef.current) return;
        stopOrbit();
        orbitPausedRef.current = false;
        const frame = () => {
            if (!map.current || orbitPausedRef.current) return;
            map.current.setBearing(map.current.getBearing() + 0.1);
            orbitRef.current = requestAnimationFrame(frame);
        };
        orbitRef.current = requestAnimationFrame(frame);
        orbitAutoStopTimeoutRef.current = window.setTimeout(() => {
            stopOrbit();
        }, 10000);
    }, [stopOrbit]);

    // Open/close drawer via URL param (using pushState to avoid Next.js Suspense remounts)
    const openDrawer = useCallback((slug: string) => {
        setLandingPanelOpen(false);
        window.history.pushState({}, '', `${window.location.pathname}?article=${slug}`);
        setArticleSlug(slug);
    }, []);

    const closeDrawer = useCallback(() => {
        stopOrbit();
        if (map.current && preOpenCameraRef.current) {
            map.current.flyTo({
                ...preOpenCameraRef.current,
                duration: 1500,
            });
            preOpenCameraRef.current = null;
        }
        window.history.pushState({}, '', window.location.pathname);
        setArticleSlug(null);
    }, [stopOrbit]);

    const backToLanding = useCallback(() => {
        closeDrawer();
        setLandingPanelOpen(true);
    }, [closeDrawer]);

    // Sync article slug from browser back/forward navigation.
    // Also reads the initial ?article= param after hydration (deep-link support).
    useEffect(() => {
        const readSlug = () =>
            setArticleSlug(new URLSearchParams(window.location.search).get('article'));
        readSlug(); // run once on mount to handle ?article= deep links
        window.addEventListener('popstate', readSlug);
        return () => window.removeEventListener('popstate', readSlug);
    }, []);

    // Sync URL param → selectedLocation state
    useEffect(() => {
        if (!articleSlug) {
            setSelectedLocation(null);
            return;
        }
        const article = articles.find(a => a.uid === articleSlug);
        if (article) {
            const location = locations.find(loc => loc.id === article.id);
            if (location) setSelectedLocation(location);
        }
    }, [articleSlug, articles, locations]);

    // Handle location selection from map markers
    const handleLocationSelect = useCallback((location: LocationData) => {
        openDrawer(location.uid);
    }, [openDrawer]);

    const handleMarkerHover = useCallback((location: LocationData) => {
        setHoveredLocation(location);
    }, []);

    const handleMarkerLeave = useCallback(() => {
        setHoveredLocation(null);
    }, []);

    const handleClearSelection = useCallback(() => {
        closeDrawer();
    }, [closeDrawer]);

    const activeClipBox = selectedTilesetId ? (clipBoxesById[selectedTilesetId] ?? FULL_BOX) : FULL_BOX;
    const activeYawDeg = selectedTilesetId ? (clipYawDegById[selectedTilesetId] ?? 0) : 0;

    // Initialize clipBox for selected tileset if it doesn't exist yet
    useEffect(() => {
        if (!selectedTilesetId) return;
        setClipBoxesById((prev) => {
            if (selectedTilesetId in prev) return prev;
            return {
                ...prev,
                [selectedTilesetId]: FULL_BOX,
            };
        });
        setClipYawDegById((prev) => {
            if (selectedTilesetId in prev) return prev;
            return {
                ...prev,
                [selectedTilesetId]: 0,
            };
        });
    }, [selectedTilesetId]);

    const setActiveBox = useCallback((box: ClippingBox) => {
        if (!selectedTilesetId) return;
        if (isDebugMode) console.log(`[Clipping] setActiveBox for tileset: ${selectedTilesetId}`, box);
        setClipBoxesById((prev) => ({
            ...prev,
            [selectedTilesetId]: box,
        }));
        setSaveState({ status: "idle" });
    }, [selectedTilesetId]);

    const updateActiveBox = useCallback((partial: Partial<ClippingBox>) => {
        if (!selectedTilesetId) return;
        if (isDebugMode) console.log(`[Clipping] updateActiveBox for tileset: ${selectedTilesetId}`, partial);
        setClipBoxesById((prev) => ({
            ...prev,
            [selectedTilesetId]: {
                ...(prev[selectedTilesetId] ?? FULL_BOX),
                ...partial,
            },
        }));
        setSaveState({ status: "idle" });
    }, [selectedTilesetId]);

    const updateActiveYawDeg = useCallback((yawDeg: number) => {
        if (!selectedTilesetId) return;
        const clean = Number.isFinite(yawDeg) ? yawDeg : 0;
        if (isDebugMode) console.log(`[Clipping] updateActiveYawDeg for tileset: ${selectedTilesetId}`, clean);
        setClipYawDegById((prev) => ({
            ...prev,
            [selectedTilesetId]: clean,
        }));
        setSaveState({ status: "idle" });
    }, [selectedTilesetId]);

    const handleSaveSelectedTileset = useCallback(async () => {
        if (!selectedTilesetId) return;

        const clipBox = clipBoxesById[selectedTilesetId] ?? FULL_BOX;
        const clipYawDeg = clipYawDegById[selectedTilesetId] ?? 0;
        setSaveState({ status: "saving" });
        try {
            const res = await fetch("/api/tilesets", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ id: selectedTilesetId, clipBox, clipYawDeg }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok) {
                throw new Error(data?.error || `HTTP ${res.status}`);
            }
            setSaveState({ status: "saved", message: "Saved to public/tilesets.json" });
            if (data.clipBox) {
                setClipBoxesById((prev) => ({ ...prev, [selectedTilesetId]: data.clipBox as ClippingBox }));
            }
            if (typeof data.clipYawDeg === "number") {
                setClipYawDegById((prev) => ({ ...prev, [selectedTilesetId]: data.clipYawDeg as number }));
            }
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : String(e);
            setSaveState({ status: "error", message });
        }
    }, [clipBoxesById, clipYawDegById, selectedTilesetId]);

    const handleCenterOnTileset = useCallback(() => {
        if (!selectedTilesetId || !map.current) return;

        const tileset = clippingDataRef.current.tilesets.find((t) => t.id === selectedTilesetId);
        if (!tileset || !tileset.bounds) {
            if (isDebugMode) console.warn(`[Clipping] Cannot center on tileset ${selectedTilesetId} - bounds not available`);
            return;
        }

        // Get the center of the bounds in world coordinates
        const bounds = tileset.bounds;
        const centerWorld = bounds.getCenter(new THREE.Vector3());

        // Convert world coordinates (meters) to geographic coordinates
        // The refCenter is DEFAULT_VIEW.center, and world coords are in meters from that point
        // Approximate conversion: 1 degree latitude ≈ 111,000 meters
        // 1 degree longitude ≈ 111,000 * cos(latitude) meters
        const refCenter = DEFAULT_VIEW.center;
        const latOffset = centerWorld.y / 111000; // meters to degrees latitude
        const lngOffset = centerWorld.x / (111000 * Math.cos(refCenter[1] * Math.PI / 180)); // meters to degrees longitude

        const targetCenter: [number, number] = [
            refCenter[0] + lngOffset,
            refCenter[1] + latOffset,
        ];

        // Calculate appropriate zoom based on bounds size
        const size = bounds.getSize(new THREE.Vector3());
        const maxSize = Math.max(size.x, size.y);
        // Convert size in meters to approximate zoom level
        // Rough approximation: larger size = lower zoom
        const estimatedZoom = Math.max(14, Math.min(18, 18 - Math.log10(maxSize / 100)));

        map.current.flyTo({
            center: targetCenter,
            zoom: estimatedZoom,
            pitch: 55,
            bearing: 0,
            duration: 1500,
        });

        if (isDebugMode) console.log(`[Clipping] Centering view on tileset ${selectedTilesetId}`, {
            center: targetCenter,
            zoom: estimatedZoom,
            boundsCenter: centerWorld,
        });
    }, [selectedTilesetId]);

    // Apply clipping dynamically when per-tileset config or clippingEnabled changes
    // Always run this effect, not just in debug mode
    useEffect(() => {
        // Keep refs in sync for async tile load callbacks
        clippingStateRef.current = { enabled: clippingEnabled, boxesById: clipBoxesById, yawDegById: clipYawDegById };

        const { tilesets, renderer } = clippingDataRef.current;
        if (!tilesets.length) return;

        if (clippingEnabled) {
            if (isDebugMode) console.log('[Clipping] Enabling per-tileset clipping (boxesById)');

            // Enable clipping on renderer (do NOT set renderer.clippingPlanes: we want per-material planes)
            if (renderer) {
                renderer.localClippingEnabled = true;
            }

            let appliedCount = 0;
            tilesets.forEach((t) => {
                // Keep bounds fresh (streaming tiles can change it)
                t.bounds = t.bounds ?? computeWorldBounds(t.group);
                if (!t.bounds) {
                    if (isDebugMode) console.log(`[Clipping] Skipping tileset ${t.id} - no bounds`);
                    return;
                }

                const rawBox = clipBoxesById[t.id] ?? FULL_BOX;
                const yaw = clipYawDegById[t.id] ?? 0;
                // Guard against inverted ranges (avoid clipping everything unintentionally)
                const normalizedBox: ClippingBox = {
                    xMin: Math.min(rawBox.xMin, rawBox.xMax),
                    xMax: Math.max(rawBox.xMin, rawBox.xMax),
                    yMin: Math.min(rawBox.yMin, rawBox.yMax),
                    yMax: Math.max(rawBox.yMin, rawBox.yMax),
                    zMin: Math.min(rawBox.zMin, rawBox.zMax),
                    zMax: Math.max(rawBox.zMin, rawBox.zMax),
                };

                const planes = createClippingPlanesFromBox(normalizedBox, t.bounds, yaw);
                applyAxisAlignedClipping(t.group, planes, true);
                if (isDebugMode) console.log(`[Clipping] Applied clipping to tileset ${t.id}:`, normalizedBox, `yaw: ${yaw}°`);
                appliedCount++;
            });
            if (isDebugMode) console.log(`[Clipping] Applied per-tileset clipping to ${appliedCount}/${tilesets.length} tilesets`);
        } else {
            if (isDebugMode) console.log('[Clipping] Disabling clipping');

            // Keep localClippingEnabled = true even when clipping is disabled
            // Remove from all tilesets
            tilesets.forEach((t) => {
                applyAxisAlignedClipping(t.group, [], false);
            });
        }
    }, [clippingEnabled, clipBoxesById, clipYawDegById]);

    // Always ensure localClippingEnabled is true regardless of debug mode
    useEffect(() => {
        if (!mapReady) return;

        const checkAndEnable = () => {
            const { renderer } = clippingDataRef.current;
            if (renderer) {
                renderer.localClippingEnabled = true;
            }
        };

        // Check immediately and periodically until renderer is available
        checkAndEnable();
        const interval = setInterval(() => {
            checkAndEnable();
            // Stop checking once renderer is set
            if (clippingDataRef.current.renderer) {
                clearInterval(interval);
            }
        }, 500);

        return () => clearInterval(interval);
    }, [mapReady]);

    // Keep map route viewport-locked and prevent page scroll leakage
    useEffect(() => {
        const setVh = () => {
            const vh = window.innerHeight * 0.01;
            document.documentElement.style.setProperty('--vh', `${vh}px`);
        };
        setVh();
        window.addEventListener('resize', setVh);
        window.addEventListener('orientationchange', setVh);

        const originalBodyOverflow = document.body.style.overflow;
        const originalBodyPosition = document.body.style.position;
        const originalBodyWidth = document.body.style.width;
        const originalBodyHeight = document.body.style.height;
        const originalHtmlOverflow = document.documentElement.style.overflow;

        // Lock page scroll for the map route on all viewports.
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';

        // Preserve existing mobile hard-lock behavior for touch devices.
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
            document.body.style.position = 'fixed';
            document.body.style.width = '100%';
            document.body.style.height = '100%';

            // Prevent touchmove on document to block pull-to-refresh
            const preventPullToRefresh = (e: TouchEvent) => {
                // Allow scrolling within elements that have overflow scroll
                const target = e.target as HTMLElement;
                const scrollableParent = target.closest('.custom-scrollbar, .mapboxgl-canvas-container, .article-drawer-scroll');
                // Allow touch events on map controls (buttons)
                const isMapControl = target.closest('.mapboxgl-ctrl-group, .mapboxgl-ctrl');
                if (!scrollableParent && !isMapControl) {
                    e.preventDefault();
                }
            };

            document.addEventListener('touchmove', preventPullToRefresh, { passive: false });

            return () => {
                window.removeEventListener('resize', setVh);
                window.removeEventListener('orientationchange', setVh);
                document.removeEventListener('touchmove', preventPullToRefresh);
                document.body.style.overflow = originalBodyOverflow;
                document.body.style.position = originalBodyPosition;
                document.body.style.width = originalBodyWidth;
                document.body.style.height = originalBodyHeight;
                document.documentElement.style.overflow = originalHtmlOverflow;
            };
        }

        return () => {
            window.removeEventListener('resize', setVh);
            window.removeEventListener('orientationchange', setVh);
            document.body.style.overflow = originalBodyOverflow;
            document.body.style.position = originalBodyPosition;
            document.body.style.width = originalBodyWidth;
            document.body.style.height = originalBodyHeight;
            document.documentElement.style.overflow = originalHtmlOverflow;
        };
    }, []);

    // Fly to selected location when it changes, save pre-open camera, start orbit
    useEffect(() => {
        if (!map.current || !selectedLocation) return;

        // Save pre-open camera state on first open or article switch
        if (!preOpenCameraRef.current || articleSlug !== prevArticleSlugRef.current) {
            preOpenCameraRef.current = {
                zoom: map.current.getZoom(),
                bearing: map.current.getBearing(),
                pitch: map.current.getPitch(),
                center: map.current.getCenter(),
            };
        }

        stopOrbit();

        const matchedTilesetIds = getTilesetIdsForSelectedLocation(selectedLocation, clippingDataRef.current.tilesets);
        const startZoomFromTileset = matchedTilesetIds
            .map((id) => startZoomByTilesetId[id])
            .find((zoom) => Number.isFinite(zoom));

        map.current.flyTo({
            center: selectedLocation.coordinates,
            zoom: startZoomFromTileset ?? DEFAULT_ARTICLE_START_Z,
            pitch: 75,
            bearing: -50,
            duration: 1500,
        });

        map.current.once('moveend', () => {
            if (isDrawerOpenRef.current && !isGalleryFullscreenOpenRef.current) {
                startOrbit();
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedLocation, startZoomByTilesetId]);

    // Sync 3D tileset visibility based on showAll flag or selected location
    useEffect(() => {
        applyTilesetVisibility();
    }, [showAll, selectedLocation, applyTilesetVisibility]);

    useEffect(() => {
        const mapInstance = map.current;
        if (!mapInstance) return;

        if (isGalleryFullscreenOpen) {
            stopOrbit();
            orbitPausedRef.current = true;
            mapInstance.dragPan.disable();
            mapInstance.dragRotate.disable();
            mapInstance.scrollZoom.disable();
            mapInstance.boxZoom.disable();
            mapInstance.keyboard.disable();
            mapInstance.touchZoomRotate.disable();
            mapInstance.doubleClickZoom.disable();
            applyTilesetVisibility({ fullscreenOpen: true });
            return;
        }

        mapInstance.dragPan.enable();
        mapInstance.dragRotate.enable();
        mapInstance.scrollZoom.enable();
        mapInstance.boxZoom.enable();
        mapInstance.keyboard.enable();
        mapInstance.touchZoomRotate.enable();
        mapInstance.doubleClickZoom.enable();

        applyTilesetVisibility({ fullscreenOpen: false });

        if (isDrawerOpenRef.current && selectedLocationRef.current) {
            startOrbit();
        }
    }, [isGalleryFullscreenOpen, mapReady, applyTilesetVisibility, startOrbit, stopOrbit]);

    useEffect(() => {
        if (map.current || !mapContainer.current) return;

        mapboxgl.accessToken = MAPBOX_TOKEN;
        map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
            center: DEFAULT_VIEW.center,
            zoom: DEFAULT_VIEW.zoom,
            pitch: DEFAULT_VIEW.pitch,
            bearing: DEFAULT_VIEW.bearing,
            maxZoom: 55,
            minZoom: 10,
            maxBounds: bounds,
            attributionControl: false,
        });

        // Add navigation controls
        map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-left');
        map.current.addControl(new ResetViewControl(() => {
            removePegmanRef.current?.();
        }, handleClearSelection), 'bottom-left');

        // Load and add layers when map is ready
        map.current.on('load', () => {
            try {
                // Add 3D tiles layers from tilesets.json
                add3DTilesLayers(map.current!, isDebugMode, showAll, clippingDataRef, clippingStateRef, selectedLocationRef, (tilesets) => {
                    applyTilesetVisibility({ tilesets });
                    if (isDebugMode) console.log('[Clipping] System ready');
                });
            } catch (error) {
                console.error('Failed to add layers:', error);
            }

            // Set map as ready for markers
            setMapReady(true);

            // Orbit pause/resume on user interaction
            map.current!.on('mousedown', () => { orbitPausedRef.current = true; });
            map.current!.on('touchstart', () => { orbitPausedRef.current = true; });
            map.current!.on('mouseup', () => {
                if (isDrawerOpenRef.current && !isGalleryFullscreenOpenRef.current) orbitPausedRef.current = false;
            });
            map.current!.on('touchend', () => {
                if (isDrawerOpenRef.current && !isGalleryFullscreenOpenRef.current) orbitPausedRef.current = false;
            });
        });

        // Clean up on unmount
        return () => {
            stopOrbit();
            map.current?.remove();
            map.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [applyTilesetVisibility]);

    // Move map controls into our wrapper for unified layout (spacing, alignment)
    useEffect(() => {
        if (!mapReady || !mapContainer.current || !mapControlsWrapperRef.current) return;
        const mapboxCtrls = mapContainer.current.querySelector('.mapboxgl-ctrl-bottom-left');
        if (mapboxCtrls && !mapControlsWrapperRef.current.contains(mapboxCtrls)) {
            mapControlsWrapperRef.current.appendChild(mapboxCtrls);
        }
    }, [mapReady]);

    return (
        <div
            className="w-full flex flex-col relative bg-black/90 overflow-hidden"
            style={{
                // `--app-height` is 100dvh wherever dvh is supported (globals.css
                // :188-197), which is already the correct "visible viewport, whatever
                // the browser chrome is doing" value.
                //
                // `min-height: -webkit-fill-available` used to sit under it, and the
                // two disagree: html carries `height: -webkit-fill-available` too, and
                // in Safari that resolves to the LARGE viewport — the height with the
                // toolbars hidden. A min-height taken from it therefore wins over the
                // dvh height whenever the chrome is actually showing, and the map
                // container ends up taller than the window it lives in. The surplus is
                // what produced a vertical scroll on the map component, which both
                // competes with Mapbox's own wheel-zoom and shifts the map in the page.
                //
                // Dropping it leaves one height source instead of two that contradict
                // each other. Also removes the last consumer of the mixed
                // vh/-webkit-fill-available sizing flagged during the mobile audit.
                height: "var(--app-height, 100vh)",
                boxSizing: "border-box",
                touchAction: "pan-x pan-y pinch-zoom",
                padding: "8px",
                paddingTop: "max(8px, env(safe-area-inset-top))",
                paddingBottom: "max(8px, env(safe-area-inset-bottom))",
                paddingLeft: "max(8px, env(safe-area-inset-left))",
                paddingRight: "max(8px, env(safe-area-inset-right))",
            }}
        >
            {/* Map controls wrapper + larger buttons */}
            <style>{`
                .map-controls-wrapper {
                    position: absolute;
                    bottom: 10px;
                    left: 10px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 10px;
                    z-index: 10000;
                }
                .map-controls-wrapper .pegman-container {
                    position: static !important;
                }
                .map-controls-wrapper .mapboxgl-ctrl-bottom-left {
                    position: static !important;
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                    gap: 10px !important;
                    margin: 0 !important;
                }
                .map-controls-wrapper .mapboxgl-ctrl-group {
                    margin: 0 !important;
                }
                .mapboxgl-ctrl-group button {
                    width: 44px !important;
                    height: 44px !important;
                }
                .mapboxgl-ctrl-group button .mapboxgl-ctrl-icon {
                    width: 44px !important;
                    height: 44px !important;
                    background-size: 24px 24px !important;
                }
                .mapboxgl-ctrl-group button svg {
                    width: 22px !important;
                    height: 22px !important;
                }
                @media (max-width: 767px) {
                    .map-controls-wrapper {
                        bottom: auto !important;
                        top: max(8px, env(safe-area-inset-top)) !important;
                        left: 8px !important;
                    }
                }
            `}</style>

            {/* Map Container with rounded frame — pointer-events: none when drawer open so touches reach drawer on mobile */}
            <div
                className={`relative w-full h-full rounded-lg overflow-hidden border border-white/20 shadow-2xl${(articleSlug || landingPanelOpen) ? ' map-controls-hidden-mobile' : ''}`}
                style={{
                    touchAction: "auto",
                    pointerEvents: "auto",
                }}
            >
                <div
                    ref={mapContainer}
                    style={{
                        width: "100%",
                        height: "100%",
                        overflow: "hidden",
                    }}
                >
                    {/* Map Markers */}
                    {mapReady && (
                        <MapMarkers
                            map={map.current}
                            articles={locations}
                            selectedLocation={selectedLocation}
                            onMarkerClick={handleLocationSelect}
                            onMarkerHover={handleMarkerHover}
                            onMarkerLeave={handleMarkerLeave}
                        />
                    )}
                    {/* Map controls: Pegman + nav + reset in unified container */}
                    {mapReady && (
                        <div ref={mapControlsWrapperRef} className="map-controls-wrapper">
                            <Pegman
                                ref={(r) => {
                                    pegmanRef.current = r;
                                    removePegmanRef.current = r?.removePegman || null;
                                }}
                                map={map.current}
                            />
                        </div>
                    )}
                </div>

                {/* Marker Tooltip - shows image on hover only */}
                {mapReady && (
                    <MarkerTooltip
                        map={map.current}
                        selectedLocation={hoveredLocation}
                    />
                )}

                {/* Expand tab — re-open landing panel when it's been dismissed */}
                {!articleSlug && !landingPanelOpen && (
                    <button
                        onClick={() => setLandingPanelOpen(true)}
                        aria-label="Open location panel"
                        className="hidden md:flex fixed z-49 items-center justify-center"
                        style={{
                            right: 'max(8px, env(safe-area-inset-right))',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '28px',
                            height: '56px',
                            borderRight: 'none',
                            borderRadius: '8px 0 0 8px',
                            background: '#f5f0e8',
                            border: '1px solid rgba(0,0,0,0.2)',
                            cursor: 'pointer',
                            color: 'rgba(0,0,0,0.45)',
                            boxShadow: '-4px 0 12px rgba(0,0,0,0.12)',
                        }}
                    >
                        <svg width="10" height="18" viewBox="0 0 10 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="8,1 2,9 8,17" />
                        </svg>
                    </button>
                )}
                {!articleSlug && !landingPanelOpen && (
                    <button
                        onClick={() => setLandingPanelOpen(true)}
                        aria-label="Open location panel"
                        className="md:hidden fixed z-49 flex items-center justify-center"
                        style={{
                            bottom: 'max(8px, env(safe-area-inset-bottom))',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: '56px',
                            height: '28px',
                            borderBottom: 'none',
                            borderRadius: '8px 8px 0 0',
                            background: '#f5f0e8',
                            border: '1px solid rgba(0,0,0,0.2)',
                            cursor: 'pointer',
                            color: 'rgba(0,0,0,0.45)',
                            boxShadow: '0 -4px 12px rgba(0,0,0,0.12)',
                        }}
                    >
                        <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="1,8 9,2 17,8" />
                        </svg>
                    </button>
                )}

                {/* Clipping Control Panel */}
                {isDebugMode && (
                    <div className="absolute top-20 md:top-28 right-4 bg-black/90 text-white p-4 rounded-lg border border-white/20 z-50 w-80 max-h-[calc(100vh-2rem)] overflow-y-auto">
                        <h3 className="text-lg font-bold mb-4">Axis-Aligned Clipping</h3>

                        <div className="mb-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={clippingEnabled}
                                    onChange={(e) => setClippingEnabled(e.target.checked)}
                                    className="w-4 h-4"
                                />
                                <span>Enable Clipping</span>
                            </label>
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-semibold mb-2">Tileset</label>
                            <select
                                value={selectedTilesetId}
                                onChange={(e) => setSelectedTilesetId(e.target.value)}
                                className="w-full bg-black/60 border border-white/20 rounded px-2 py-2 text-sm"
                            >
                                <option value="" disabled>
                                    {tilesetsUi.length ? "Select a tileset" : "No tilesets found"}
                                </option>
                                {tilesetsUi.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.id}
                                    </option>
                                ))}
                            </select>

                            <div className="mt-2 flex items-center gap-2">
                                <button
                                    onClick={handleSaveSelectedTileset}
                                    disabled={!selectedTilesetId || saveState.status === "saving"}
                                    className="px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-50 disabled:hover:bg-white/10 rounded text-xs"
                                >
                                    {saveState.status === "saving" ? "Saving…" : "Save"}
                                </button>
                                <button
                                    onClick={handleCenterOnTileset}
                                    disabled={!selectedTilesetId}
                                    className="px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-50 disabled:hover:bg-white/10 rounded text-xs"
                                    title="Center view on selected tileset"
                                >
                                    Center
                                </button>
                                <div className="text-xs opacity-80">
                                    {saveState.status === "saved" ? (saveState.message ?? "Saved") : null}
                                    {saveState.status === "error" ? (saveState.message ?? "Save failed") : null}
                                </div>
                            </div>
                        </div>

                        {clippingEnabled && selectedTilesetId && (
                            <div className="space-y-4">
                                {/* Rotation */}
                                <div>
                                    <label className="block text-sm font-semibold mb-2">Clip Rotation (Yaw)</label>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs">Yaw: {activeYawDeg.toFixed(0)}°</label>
                                            <button
                                                onClick={() => updateActiveYawDeg(0)}
                                                className="px-2 py-1 bg-white/10 hover:bg-white/20 rounded text-[10px]"
                                            >
                                                Reset
                                            </button>
                                        </div>
                                        <input
                                            type="range"
                                            min="-180"
                                            max="180"
                                            step="1"
                                            value={activeYawDeg}
                                            onChange={(e) => updateActiveYawDeg(parseFloat(e.target.value))}
                                            className="w-full"
                                        />
                                    </div>
                                </div>

                                {/* X Axis */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="block text-sm font-semibold">X Axis</label>
                                        <span className="text-xs opacity-80">
                                            {activeClipBox.xMin.toFixed(2)} - {activeClipBox.xMax.toFixed(2)}
                                        </span>
                                    </div>
                                    <DualRangeSlider
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        valueMin={activeClipBox.xMin}
                                        valueMax={activeClipBox.xMax}
                                        onChange={(min, max) => updateActiveBox({ xMin: min, xMax: max })}
                                    />
                                </div>

                                {/* Y Axis */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="block text-sm font-semibold">Y Axis</label>
                                        <span className="text-xs opacity-80">
                                            {activeClipBox.yMin.toFixed(2)} - {activeClipBox.yMax.toFixed(2)}
                                        </span>
                                    </div>
                                    <DualRangeSlider
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        valueMin={activeClipBox.yMin}
                                        valueMax={activeClipBox.yMax}
                                        onChange={(min, max) => updateActiveBox({ yMin: min, yMax: max })}
                                    />
                                </div>

                                {/* Z Axis */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="block text-sm font-semibold">Z Axis</label>
                                        <span className="text-xs opacity-80">
                                            {activeClipBox.zMin.toFixed(2)} - {activeClipBox.zMax.toFixed(2)}
                                        </span>
                                    </div>
                                    <DualRangeSlider
                                        min={0}
                                        max={1}
                                        step={0.01}
                                        valueMin={activeClipBox.zMin}
                                        valueMax={activeClipBox.zMax}
                                        onChange={(min, max) => updateActiveBox({ zMin: min, zMax: max })}
                                    />
                                </div>

                                {/* Presets */}
                                <div className="pt-4 border-t border-white/20">
                                    <label className="block text-sm font-semibold mb-2">Presets</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => setActiveBox(FULL_BOX)}
                                            className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded text-xs"
                                        >
                                            Full
                                        </button>
                                        <button
                                            onClick={() => setActiveBox({ xMin: 0.5, xMax: 1, yMin: 0.5, yMax: 1, zMin: 0, zMax: 1 })}
                                            className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded text-xs"
                                        >
                                            Upper Right
                                        </button>
                                        <button
                                            onClick={() => setActiveBox({ xMin: 0, xMax: 0.5, yMin: 0, yMax: 0.5, zMin: 0, zMax: 1 })}
                                            className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded text-xs"
                                        >
                                            Lower Left
                                        </button>
                                        <button
                                            onClick={() => setActiveBox({ xMin: 0.25, xMax: 0.75, yMin: 0.25, yMax: 0.75, zMin: 0, zMax: 1 })}
                                            className="px-3 py-2 bg-white/10 hover:bg-white/20 rounded text-xs"
                                        >
                                            Center 50%
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <ArticleDrawer
                slug={articleSlug}
                lang={lang}
                articles={articles}
                onOpenArticle={openDrawer}
                onClose={articleSlug ? closeDrawer : () => setLandingPanelOpen(false)}
                onBack={backToLanding}
                onSizeChange={setDrawerSize}
                onGalleryFullscreenChange={setIsGalleryFullscreenOpen}
                maxState={articleSlug ? undefined : 'inset'}
            >
                {!articleSlug && landingPanelOpen ? (
                    <LandingPanelContent
                        articles={articles}
                        selectedArticleSlug={articleSlug}
                        onOpenArticle={openDrawer}
                        lang={lang}
                        landingDrawerImage={landingDrawerImage}
                    />
                ) : null}
            </ArticleDrawer>
        </div>
    );
};

export default Map3DClient;

