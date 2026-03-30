'use client';

import { useEffect } from 'react';
import mapboxgl from 'mapbox-gl';
import { LocationData } from './types';

interface MapMarkersProps {
    map: mapboxgl.Map | null;
    articles: LocationData[];
    selectedLocation: LocationData | null;
    onMarkerClick: (location: LocationData) => void;
    onMarkerHover?: (location: LocationData) => void;
    onMarkerLeave?: () => void;
}

const createMarkerElement = (location: LocationData, isSelected: boolean): HTMLDivElement => {
    const el = document.createElement('div');
    el.className = 'marker-with-label';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.cursor = 'pointer';
    el.style.transition = 'transform 0.2s';
    if (isSelected) {
        el.style.transform = 'scale(1)';
    }

    // Create the marker dot
    const markerDot = document.createElement('div');
    markerDot.style.width = '24px';
    markerDot.style.height = '24px';
    markerDot.style.borderRadius = '50%';
    markerDot.style.backgroundColor = location.enabled ? '#FFCC00' : '#808080';
    markerDot.style.border = '2px solid white';
    markerDot.style.boxShadow = isSelected ? '0 4px 8px rgba(0,0,0,0.5)' : '0 2px 4px rgba(0,0,0,0.3)';
    markerDot.style.transition = 'transform 0.2s, box-shadow 0.2s';
    if (isSelected) {
        markerDot.style.transform = 'scale(1.2)';
    }

    // Create the label
    const label = document.createElement('div');
    label.textContent = location.title;
    label.style.marginLeft = '8px';
    label.style.padding = '4px 8px';
    label.style.backgroundColor = isSelected ? 'rgba(0, 0, 0, 0.95)' : 'rgba(0, 0, 0, 0.8)';
    label.style.color = '#FFE8E8';
    label.style.borderRadius = '4px';
    label.style.fontFamily = 'var(--font-averia-serif-libre, serif)';
    label.style.fontSize = isSelected ? '17px' : '12px'; // 40% larger when selected
    label.style.fontWeight = '500';
    label.style.whiteSpace = 'nowrap';
    label.style.boxShadow = isSelected ? '0 4px 8px rgba(0,0,0,0.5)' : '0 2px 4px rgba(0,0,0,0.3)';
    label.style.border = '1px solid rgba(255, 255, 255, 0.2)';
    label.style.transition = 'all 0.2s';

    el.appendChild(markerDot);
    el.appendChild(label);

    // Add hover effects
    el.addEventListener('mouseenter', () => {
        markerDot.style.transform = 'scale(1.2)';
        label.style.backgroundColor = 'rgba(0, 0, 0, 0.95)';
        label.style.boxShadow = '0 4px 8px rgba(0,0,0,0.4)';
    });

    el.addEventListener('mouseleave', () => {
        if (!isSelected) {
            markerDot.style.transform = 'scale(1)';
            label.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
            label.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
        }
    });

    return el;
};

const MapMarkers: React.FC<MapMarkersProps> = ({ map, articles, selectedLocation, onMarkerClick, onMarkerHover, onMarkerLeave }) => {
    useEffect(() => {
        // Guard: map may have been removed (getCanvasContainer is deleted on map.remove())
        if (!map || !map.getCanvasContainer() || articles.length === 0) return;

        const markers: mapboxgl.Marker[] = [];

        articles.forEach((location) => {
            const isSelected = selectedLocation?.id === location.id;
            const el = createMarkerElement(location, isSelected);

            el.addEventListener('click', () => {
                onMarkerClick(location);
            });

            el.addEventListener('mouseenter', () => {
                onMarkerHover?.(location);
            });

            el.addEventListener('mouseleave', () => {
                onMarkerLeave?.();
            });

            const marker = new mapboxgl.Marker({
                element: el,
                anchor: 'left'
            })
                .setLngLat(location.coordinates)
                .addTo(map);

            markers.push(marker);
        });

        return () => {
            markers.forEach(marker => marker.remove());
        };
    }, [map, articles, selectedLocation, onMarkerClick, onMarkerHover, onMarkerLeave]);

    return null;
};

export default MapMarkers;
