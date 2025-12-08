"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ThreejsSceneLayer, Tileset } from "mapbox-3d-tiles";
import * as THREE from "three";
import MapMarkers from "./MapMarkers";
import ArticleSidebar from "./ArticleSidebar";
import Pegman, { PegmanRef } from "./Pegman";
import type { LocationData } from "./types";
import type { ArticlePostDocument } from "@/prismicio-types";
import { SimpleLocale } from "@/i18n";
import { articlesToLocations } from "@/utils/articleToLocation";

const MAPBOX_TOKEN = "pk.eyJ1IjoicGxpbmlvZnVzZWQiLCJhIjoiY21naWhicG5vMDk4ZTJtcHA2dndsaW15OSJ9.OEnAWz7s9lC1vvMVs6ij6A";

interface TilesetConfig {
    id: string;
    url: string;
    positionz: number;
    clipY?: number; // % of height to keep (50 = bottom half, 100 = no clip)
    hide?: boolean;
    clip?: GeoJSON.Feature<GeoJSON.Polygon> | false | null;
}

// Apply clipping planes to all materials in a group
function applyClippingToGroup(group: THREE.Object3D, planes: THREE.Plane[]) {
    group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
                m.clippingPlanes = planes;
                m.needsUpdate = true;
            });
        }
    });
}

// Create a horizontal clipping plane at clipY% of the bounding box height
// clipY=50 keeps bottom 50%, clips top 50%
function createClipPlane(group: THREE.Object3D, clipY: number): THREE.Plane {
    const box = new THREE.Box3().setFromObject(group);
    const y = box.min.y + (box.max.y - box.min.y) * (clipY / 100);
    return new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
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
async function add3DTilesLayers(mapInstance: mapboxgl.Map, isDebugMode: boolean) {
    try {
        const response = await fetch('/tilesets.json');
        const tilesets: TilesetConfig[] = await response.json();

        // Create a single scene for all tilesets
        const scene = new ThreejsSceneLayer({
            id: "3d-tiles-scene",
            refCenter: DEFAULT_VIEW.center,
        });

        mapInstance.addLayer(scene);

        // Enable local clipping on the WebGL renderer after the layer is added
        // This is required for THREE.js clipping planes to work
        mapInstance.once('render', () => {
            const webGLRenderer = scene.getWebGLRenderer();
            if (webGLRenderer) {
                webGLRenderer.localClippingEnabled = true;
            }
        });

        const displayParams = {
            errorTarget: 6,
            maxDepth: 15,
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

            // Render clip polygon as red outline if present (debug only)
            if (isDebugMode && config.clip && typeof config.clip === 'object') {
                const sourceId = `clip-${config.id}`;
                mapInstance.addSource(sourceId, { type: 'geojson', data: config.clip });
                mapInstance.addLayer({
                    id: `${sourceId}-line`,
                    type: 'line',
                    source: sourceId,
                    paint: { 'line-color': '#ff0000', 'line-width': 2 }
                });
            }

            let clipPlane: THREE.Plane | null = null;

            const tileset = scene.addTileset({
                id: config.id,
                url: config.url,
                onLoadTileset: (loadedTileset: Tileset) => {
                    if (loadedTileset.group) {
                        loadedTileset.group.position.z += config.positionz;

                        // Vertical Y-axis clipping: clipY=50 keeps bottom half, clips top half
                        if (config.clipY !== undefined && config.clipY < 100) {
                            clipPlane = createClipPlane(loadedTileset.group, config.clipY);
                            applyClippingToGroup(loadedTileset.group, [clipPlane]);

                            // Apply to newly loaded tiles
                            loadedTileset.tiles?.addEventListener('load-model', (e: { scene: THREE.Object3D }) => {
                                if (clipPlane) applyClippingToGroup(e.scene, [clipPlane]);
                            });
                        }
                    }
                },
            });

            tileset.setDisplayParams(displayParams);

            // Only enable debug mode if ?debug=true query param is present
            if (isDebugMode) {
                tileset.setDebugParams(debugParams);
            }
        }
    } catch (error) {
        console.error('Failed to load 3D tilesets:', error);
    }
}

// Custom Reset View Control
class ResetViewControl implements mapboxgl.IControl {
    private container: HTMLDivElement | null = null;
    private map: mapboxgl.Map | null = null;
    private onResetCallback: (() => void) | null = null;

    constructor(onReset?: () => void) {
        this.onResetCallback = onReset || null;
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
        `;
        button.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 16 16"><path fill="#333333" stroke="#333333" stroke-width="1" d="M14 8a5.98 5.98 0 0 1-1.759 4.243A5.98 5.98 0 0 1 8 14a6 6 0 0 1-4.243-1.758a6 6 0 0 1-1.285-1.905a.75.75 0 1 1 1.38-.586c.229.537.553 1.019.966 1.43c.412.414.894.738 1.431.967a4.55 4.55 0 0 0 3.503 0a4.5 4.5 0 0 0 1.429-.965A4.5 4.5 0 0 0 12.501 8a4.48 4.48 0 0 0-1.319-3.181a4.5 4.5 0 0 0-1.431-.967a4.55 4.55 0 0 0-3.503 0A4.5 4.5 0 0 0 4.257 5.5h1.992a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 0 1 1.5 0v1.282q.124-.142.259-.275a6 6 0 0 1 1.904-1.285a6.04 6.04 0 0 1 4.673 0a6 6 0 0 1 1.907 1.286A6 6 0 0 1 13.999 8z"/></svg>
        `;

        button.addEventListener('click', () => {
            // Remove pegman from map
            this.onResetCallback?.();

            // Reset the map view
            this.map?.flyTo({
                center: DEFAULT_VIEW.center,
                zoom: DEFAULT_VIEW.zoom,
                pitch: DEFAULT_VIEW.pitch,
                bearing: DEFAULT_VIEW.bearing,
                duration: 1000,
            });
        });

        this.container.appendChild(button);
        return this.container;
    }

    onRemove(): void {
        this.container?.remove();
        this.map = null;
    }
}

interface Map3DClientProps {
    articles: ArticlePostDocument[];
    lang: SimpleLocale;
}

export const Map3DClient: React.FC<Map3DClientProps> = ({ articles, lang }) => {
    const searchParams = useSearchParams();
    const isDebugMode = searchParams.get('debug') === 'true';

    const mapContainer = useRef<HTMLDivElement | null>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const pegmanRef = useRef<PegmanRef | null>(null);
    const removePegmanRef = useRef<(() => void) | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const [selectedArticle, setSelectedArticle] = useState<ArticlePostDocument | null>(null);
    const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

    // Transform articles to location data for the map
    const locations = useMemo(() => {
        return articlesToLocations(articles, lang);
    }, [articles, lang]);

    // Handle article selection from sidebar
    const handleSelectArticle = useCallback((article: ArticlePostDocument) => {
        setSelectedArticle(article);

        // Find corresponding location and select it
        const location = locations.find(loc => loc.id === article.id);
        if (location) {
            setSelectedLocation(location);
        }
    }, [locations]);

    // Handle location selection from map markers
    const handleLocationSelect = useCallback((location: LocationData) => {
        setSelectedLocation(location);

        // Find corresponding article and select it
        const article = articles.find(a => a.id === location.id);
        if (article) {
            setSelectedArticle(article);
        }

        // Fly to selected location
        if (map.current) {
            map.current.flyTo({
                center: location.coordinates,
                zoom: 16,
                pitch: 55,
                bearing: -30,
                duration: 1500,
            });
        }
    }, [articles]);

    const handleMapInteraction = useCallback(() => {
        // Handle map interaction state if needed
    }, []);

    const handleClearSelection = useCallback(() => {
        setSelectedArticle(null);
        setSelectedLocation(null);
    }, []);

    // Fix mobile viewport height and lock page scroll on mount
    useEffect(() => {
        const setVh = () => {
            const vh = window.innerHeight * 0.01;
            document.documentElement.style.setProperty('--vh', `${vh}px`);
        };
        setVh();
        window.addEventListener('resize', setVh);
        window.addEventListener('orientationchange', setVh);

        // Lock body scroll on mobile to prevent pull-to-refresh
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
            document.body.style.overflow = 'hidden';
            document.body.style.position = 'fixed';
            document.body.style.width = '100%';
            document.body.style.height = '100%';
            document.documentElement.style.overflow = 'hidden';

            // Prevent touchmove on document to block pull-to-refresh
            const preventPullToRefresh = (e: TouchEvent) => {
                // Allow scrolling within elements that have overflow scroll
                const target = e.target as HTMLElement;
                const scrollableParent = target.closest('.custom-scrollbar, .mapboxgl-canvas-container');
                if (!scrollableParent) {
                    e.preventDefault();
                }
            };

            document.addEventListener('touchmove', preventPullToRefresh, { passive: false });

            return () => {
                window.removeEventListener('resize', setVh);
                window.removeEventListener('orientationchange', setVh);
                document.removeEventListener('touchmove', preventPullToRefresh);
                document.body.style.overflow = '';
                document.body.style.position = '';
                document.body.style.width = '';
                document.body.style.height = '';
                document.documentElement.style.overflow = '';
            };
        }

        return () => {
            window.removeEventListener('resize', setVh);
            window.removeEventListener('orientationchange', setVh);
        };
    }, []);

    // Fly to selected location when it changes
    useEffect(() => {
        if (!map.current || !selectedLocation) return;

        map.current.flyTo({
            center: selectedLocation.coordinates,
            zoom: 16,
            pitch: 55,
            bearing: -30,
            duration: 1500,
        });
    }, [selectedLocation]);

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
        });

        // Add navigation controls
        map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
        map.current.addControl(new ResetViewControl(() => {
            removePegmanRef.current?.();
        }), 'bottom-right');

        // Load and add layers when map is ready
        map.current.on('load', () => {
            try {
                // Add the road layer
                if (map.current && !map.current.getSource('road-route')) {
                    map.current.addSource('road-route', {
                        type: 'geojson',
                        data: '/map-road.geojson'
                    });

                    // Add the dashed line layer
                    map.current.addLayer({
                        id: 'road-route-line',
                        type: 'line',
                        source: 'road-route',
                        layout: {
                            'line-join': 'round',
                            'line-cap': 'round'
                        },
                        paint: {
                            'line-color': '#C93535',
                            'line-width': 8,
                            'line-dasharray': [3, 2],
                            'line-opacity': 0.6
                        }
                    });
                }

                // Add 3D tiles layers from tilesets.json
                add3DTilesLayers(map.current!, isDebugMode);
            } catch (error) {
                console.error('Failed to add layers:', error);
            }

            // Set map as ready for markers
            setMapReady(true);
        });

        // Clean up on unmount
        return () => {
            map.current?.remove();
            map.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div
            className="w-full flex flex-col relative bg-black/90 overflow-hidden"
            style={{
                height: "var(--app-height, 100vh)",
                minHeight: "-webkit-fill-available",
                touchAction: "pan-x pan-y pinch-zoom",
                padding: "8px",
                paddingTop: "max(8px, env(safe-area-inset-top))",
                paddingBottom: "max(8px, env(safe-area-inset-bottom))",
                paddingLeft: "max(8px, env(safe-area-inset-left))",
                paddingRight: "max(8px, env(safe-area-inset-right))",
            }}
        >
            {/* Larger map controls + position controls top-left on mobile, hide attribution */}
            <style>{`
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
                    .mapboxgl-ctrl-bottom-right {
                        display: block !important;
                        bottom: auto !important;
                        top: 8px !important;
                        left: 8px !important;
                        right: auto !important;
                        z-index: 70 !important;
                    }
                    .mapboxgl-ctrl-attrib {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Map Container with rounded frame */}
            <div
                className="relative w-full h-full rounded-lg overflow-hidden border border-white/20 shadow-2xl"
                style={{ touchAction: "auto" }}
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
                        />
                    )}
                    {/* Pegman for street view style placement */}
                    {mapReady && (
                        <Pegman
                            ref={(r) => {
                                pegmanRef.current = r;
                                removePegmanRef.current = r?.removePegman || null;
                            }}
                            map={map.current}
                        />
                    )}
                </div>

                <ArticleSidebar
                    articles={articles}
                    selectedArticle={selectedArticle}
                    onSelectArticle={handleSelectArticle}
                    onMapInteraction={handleMapInteraction}
                    onClearSelection={handleClearSelection}
                    lang={lang}
                />
            </div>
        </div>
    );
};

export default Map3DClient;

