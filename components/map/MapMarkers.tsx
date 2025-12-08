'use client';

import { useEffect } from 'react';
import mapboxgl from 'mapbox-gl';
import { LocationData } from './types';

interface MapMarkersProps {
    map: mapboxgl.Map | null;
    articles: LocationData[];
    onMarkerClick: (location: LocationData) => void;
}

const createMarkerElement = (location: LocationData): HTMLDivElement => {
    const el = document.createElement('div');
    el.className = 'marker-with-label';
    el.style.display = 'flex';
    el.style.alignItems = 'center';
    el.style.cursor = 'pointer';

    // Create the marker dot
    const markerDot = document.createElement('div');
    markerDot.style.width = '24px';
    markerDot.style.height = '24px';
    markerDot.style.borderRadius = '50%';
    markerDot.style.backgroundColor = location.enabled ? '#FFCC00' : '#808080';
    markerDot.style.border = '2px solid white';
    markerDot.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
    markerDot.style.transition = 'transform 0.2s';

    // Create the label
    const label = document.createElement('div');
    label.textContent = location.title;
    label.style.marginLeft = '8px';
    label.style.padding = '4px 8px';
    label.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
    label.style.color = '#FFE8E8';
    label.style.borderRadius = '4px';
    label.style.fontSize = '12px';
    label.style.fontWeight = '500';
    label.style.whiteSpace = 'nowrap';
    label.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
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
        markerDot.style.transform = 'scale(1)';
        label.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        label.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
    });

    return el;
};

const MapMarkers: React.FC<MapMarkersProps> = ({ map, articles, onMarkerClick }) => {
    useEffect(() => {
        if (!map || articles.length === 0) return;

        const markers: mapboxgl.Marker[] = [];

        articles.forEach((location) => {
            const el = createMarkerElement(location);

            el.addEventListener('click', () => {
                onMarkerClick(location);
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
    }, [map, articles, onMarkerClick]);

    return null;
};

export default MapMarkers;
