'use client';

import { useEffect, useState, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import Image from 'next/image';
import type { LocationData } from './types';

interface MarkerTooltipProps {
    map: mapboxgl.Map | null;
    selectedLocation: LocationData | null;
}

const MarkerTooltip: React.FC<MarkerTooltipProps> = ({ map, selectedLocation }) => {
    const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
    const [imageLoaded, setImageLoaded] = useState(false);
    const tooltipRef = useRef<HTMLDivElement>(null);

    // Reset image loaded state when location changes
    useEffect(() => {
        setImageLoaded(false);
    }, [selectedLocation?.id]);

    useEffect(() => {
        if (!map || !selectedLocation || !selectedLocation.imageUrl) {
            setPosition(null);
            setImageLoaded(false);
            return;
        }

        const updatePosition = () => {
            const point = map.project(selectedLocation!.coordinates);
            // Position tooltip above and to the right of the marker
            // Adjust offset to account for marker size (24px) and spacing
            setPosition({
                x: point.x + 32,
                y: point.y - 32,
            });
        };

        // Update position on map move/zoom/resize
        map.on('move', updatePosition);
        map.on('zoom', updatePosition);
        map.on('resize', updatePosition);
        updatePosition();

        return () => {
            map.off('move', updatePosition);
            map.off('zoom', updatePosition);
            map.off('resize', updatePosition);
        };
    }, [map, selectedLocation]);

    if (!selectedLocation || !selectedLocation.imageUrl || !position) {
        return null;
    }

    return (
        <div
            ref={tooltipRef}
            className="absolute pointer-events-none z-[10001] transition-opacity duration-200"
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
                transform: 'translate(0, -100%)',
                opacity: imageLoaded ? 1 : 0,
            }}
        >
            <div className="bg-black/90 backdrop-blur-md rounded-lg border border-white/20 shadow-2xl overflow-hidden w-48 md:w-64">
                <div className="relative w-full aspect-[4/3]">
                    <Image
                        src={selectedLocation.imageUrl}
                        alt={selectedLocation.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 192px, 256px"
                        loading="lazy"
                        unoptimized
                        onLoad={() => setImageLoaded(true)}
                        onError={() => setImageLoaded(false)}
                    />
                </div>
            </div>
        </div>
    );
};

export default MarkerTooltip;

