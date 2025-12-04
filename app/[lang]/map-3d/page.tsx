"use client";

import React, { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { ThreejsSceneLayer } from "mapbox-3d-tiles";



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

export default function MapArcGISPage() {
    const mapContainer = useRef<HTMLDivElement | null>(null);
    const map = useRef<mapboxgl.Map | null>(null);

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
            maxZoom: 20,
            // minZoom: 10,
            // maxBounds: bounds,
        });

        // Add navigation controls
        map.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

        // Add 3D tiles layer on load
        map.current.on("load", function () {
            const scene = new ThreejsSceneLayer({
                id: "test-scene",
                refCenter: DEFAULT_VIEW.center,
            });

            map.current!.addLayer(scene);

            const tileset = scene.addTileset({
                id: "test-model3",
                url: "https://geoml-fused.s3.us-west-2.amazonaws.com/images/photogrammetry_outputs/demo_28oct2025_pozachurince_dia4/3dtiles_cesium_v1p0/tileset.json",
                onLoadTileset: (loadedTileset) => {
                    // Move the tileset up (positive Y = up in Three.js)
                    if (loadedTileset.group) {
                        loadedTileset.group.position.z += 679; // Adjust this value as needed
                    }
                },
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

            tileset.setDebugParams(debugParams);
            tileset.setDisplayParams(displayParams);
        });

        // Clean up on unmount
        return () => {
            map.current?.remove();
            map.current = null;
        };
    }, []);

    return (
        <main className="h-screen w-screen">
            <div
                ref={mapContainer}
                style={{
                    width: "100%",
                    height: "100%",
                }}
            />
        </main>
    );
}
