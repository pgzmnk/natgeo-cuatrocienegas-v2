"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import MapMarkers from "./MapMarkers";
import type { LocationData } from "./types";

const MAPBOX_TOKEN = "pk.eyJ1IjoicGxpbmlvZnVzZWQiLCJhIjoiY21naWhicG5vMDk4ZTJtcHA2dndsaW15OSJ9.OEnAWz7s9lC1vvMVs6ij6A";

// Define bounds for Cuatro Ciénegas area
const bounds: mapboxgl.LngLatBoundsLike = [
    [-102.35, 26.75], // Southwest coordinates
    [-101.85, 27.10], // Northeast coordinates
];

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
            center: [-102.11352283343908, 26.903597259473884],
            zoom: 12,
            pitch: 55,
            maxZoom: 17,
            minZoom: 10,
            maxBounds: bounds,
        });

        // Add navigation controls - top-left on mobile, bottom-right on desktop
        const isMobile = window.innerWidth < 768;
        map.current.addControl(
            new mapboxgl.NavigationControl(),
            isMobile ? 'top-left' : 'bottom-right'
        );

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
        <div
            ref={mapContainer}
            style={{
                width: "100%",
                height: "100vh",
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
    );
};

export default MapboxIndex;
