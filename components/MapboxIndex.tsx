"use client";

import React, { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

const MAPBOX_TOKEN = "pk.eyJ1IjoicGxpbmlvZnVzZWQiLCJhIjoiY21naWhicG5vMDk4ZTJtcHA2dndsaW15OSJ9.OEnAWz7s9lC1vvMVs6ij6A";

// Define bounds for Cuatro Ciénegas area
const bounds: mapboxgl.LngLatBoundsLike = [
    [-102.35, 26.75], // Southwest coordinates
    [-101.85, 27.10], // Northeast coordinates
];

export const MapboxIndex: React.FC = () => {
    const mapContainer = useRef<HTMLDivElement | null>(null);
    const map = useRef<mapboxgl.Map | null>(null);

    useEffect(() => {
        if (map.current || !mapContainer.current) return;

        mapboxgl.accessToken = MAPBOX_TOKEN;
        map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: "mapbox://styles/pliniofused/cmgihmkc4002t01qnauk54yxg",
            center: [-102.11352283343908, 26.903597259473884],
            zoom: 12,
            pitch: 55, // Tilt the map for 3D effect
            maxZoom: 17,
            minZoom: 10,
            maxBounds: bounds, // Restrict panning to bounds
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
        />
    );
};

export default MapboxIndex;

