"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import MapMarkers from "./MapMarkers";
import { PegmanControl } from "./PegmanControl";
import type { LocationData } from "./types";

const MAPBOX_TOKEN = "pk.eyJ1IjoicGxpbmlvZnVzZWQiLCJhIjoiY21naWhicG5vMDk4ZTJtcHA2dndsaW15OSJ9.OEnAWz7s9lC1vvMVs6ij6A";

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
            width: 29px;
            height: 29px;
            cursor: pointer;
        `;
        button.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><path fill="#333333" stroke="#333333" stroke-width="1" d="M14 8a5.98 5.98 0 0 1-1.759 4.243A5.98 5.98 0 0 1 8 14a6 6 0 0 1-4.243-1.758a6 6 0 0 1-1.285-1.905a.75.75 0 1 1 1.38-.586c.229.537.553 1.019.966 1.43c.412.414.894.738 1.431.967a4.55 4.55 0 0 0 3.503 0a4.5 4.5 0 0 0 1.429-.965A4.5 4.5 0 0 0 12.501 8a4.48 4.48 0 0 0-1.319-3.181a4.5 4.5 0 0 0-1.431-.967a4.55 4.55 0 0 0-3.503 0A4.5 4.5 0 0 0 4.257 5.5h1.992a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 0 1 1.5 0v1.282q.124-.142.259-.275a6 6 0 0 1 1.904-1.285a6.04 6.04 0 0 1 4.673 0a6 6 0 0 1 1.907 1.286A6 6 0 0 1 13.999 8z"/></svg>
        `;

        button.addEventListener('click', () => {
            // Call the reset callback (removes pegman)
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

interface MapboxIndexProps {
    locations: LocationData[];
    selectedLocation: LocationData | null;
    onLocationSelect: (location: LocationData) => void;
}

export const MapboxIndex: React.FC<MapboxIndexProps> = ({
    locations,
    selectedLocation,
    onLocationSelect,
}) => {
    const mapContainer = useRef<HTMLDivElement | null>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const [mapReady, setMapReady] = useState(false);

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

    // Handle location selection from markers
    const handleMarkerClick = useCallback((location: LocationData) => {
        onLocationSelect(location);
    }, [onLocationSelect]);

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
            maxZoom: 17,
            minZoom: 10,
            maxBounds: bounds,
        });

        // Add navigation controls (always bottom-right, CSS handles mobile positioning)
        map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
        const pegmanControl = new PegmanControl();
        map.current.addControl(pegmanControl, 'bottom-right');
        map.current.addControl(new ResetViewControl(() => pegmanControl.removePegman()), 'bottom-right');


        // Load and add the road layer when map is ready
        map.current.on('load', () => {
            try {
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
            } catch (error) {
                console.error('Failed to add road layer:', error);
            }

            // Set map as ready for markers
            setMapReady(true);
        });

        // Clean up on unmount
        return () => {
            map.current?.remove();
            map.current = null;
        };
    }, []);

    return (
        <>
            {/* Position controls top-left on mobile, hide attribution */}
            <style>{`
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
                        onMarkerClick={handleMarkerClick}
                    />
                )}
            </div>
        </>
    );
};

export default MapboxIndex;
