"use client";

import React, { useRef, useCallback, useEffect, useState, useImperativeHandle, forwardRef } from "react";
import mapboxgl from "mapbox-gl";

// Local sprite files
const PEGMAN_SPRITE = '/runway-3x.png';
const PEGMAN_DRAGGING = '/dropping-3x.png';

// runway-3x.png has 4 rows (top to bottom):
// 1st = hovered, 2nd = default/normal, 3rd = empty (on map), 4th = initial dragging
// Reference: 70px container, 55px bg-size, -10px -65px position
// Scaled for 29px container: 55 * (29/70) ≈ 23px

// Sprite positions for button (scaled up for larger 44px container)
const SPRITE_HOVER = { size: '35px', position: '-6px 0px' };      // 1st row (top)
const SPRITE_NORMAL = { size: '35px', position: '-6px -41px' };   // 2nd row
const SPRITE_EMPTY = { size: '35px', position: '-6px -82px' };    // 3rd row

// Larger dragging sprite (dropping-3x.png) for when actively moving
// Reference: 100px bg-size, -25px -35px position
const SPRITE_DRAGGING = { size: '90px', position: '-22px -30px' };

interface PegmanProps {
    map: mapboxgl.Map | null;
}

export interface PegmanRef {
    removePegman: () => void;
}

interface PegmanMarkerState {
    lngLat: mapboxgl.LngLat;
    marker: mapboxgl.Marker;
}

export const Pegman = forwardRef<PegmanRef, PegmanProps>(({ map }, ref) => {
    const pegmanRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [pegmanOnMap, setPegmanOnMap] = useState<PegmanMarkerState | null>(null);
    const [isHovering, setIsHovering] = useState(false);

    // Drag state refs (avoid re-renders during drag)
    const dragState = useRef({
        isDragging: false,
        startX: 0,
        startY: 0,
        lastX: 0,
        inactivityTimeout: null as ReturnType<typeof setTimeout> | null,
    });

    const MAX_ROTATION = 50;
    const INACTIVITY_DELAY = 25;

    // Remove pegman from map
    const removePegmanFromMap = useCallback(() => {
        if (pegmanOnMap) {
            pegmanOnMap.marker.remove();
            setPegmanOnMap(null);
        }
    }, [pegmanOnMap]);

    // Expose removePegman via ref
    useImperativeHandle(ref, () => ({
        removePegman: removePegmanFromMap,
    }), [removePegmanFromMap]);

    // Place pegman on map at location
    const placePegmanOnMap = useCallback((lngLat: mapboxgl.LngLat) => {
        if (!map) return;

        // Remove existing pegman
        if (pegmanOnMap) {
            pegmanOnMap.marker.remove();
        }

        // Create marker element - show standing pegman (2nd sprite row)
        const el = document.createElement('div');
        el.className = 'pegman-on-map';
        el.style.cssText = `
            width: 80px;
            height: 80px;
            background-image: url(${PEGMAN_SPRITE});
            background-size: 80px;
            background-position: -20px -80px;
            background-repeat: no-repeat;
            filter: drop-shadow(2px 4px 8px rgba(0,0,0,0.4));
            cursor: grab;
        `;

        // Double-click to remove
        el.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            removePegmanFromMap();
        });

        const marker = new mapboxgl.Marker({
            element: el,
            anchor: 'bottom',
            draggable: true,
        })
            .setLngLat(lngLat)
            .addTo(map);

        // Listen for drag end to recenter map
        marker.on('dragend', () => {
            const newLngLat = marker.getLngLat();
            setPegmanOnMap(prev => prev ? { ...prev, lngLat: newLngLat } : null);

            // Recenter map on new position
            map.flyTo({
                center: newLngLat,
                zoom: 20,
                pitch: 75,
                duration: 600,
            });
        });

        setPegmanOnMap({ lngLat, marker });

        // Fly to location
        map.flyTo({
            center: lngLat,
            zoom: 20,
            pitch: 75,
            bearing: map.getBearing() + 30,
            duration: 1200,
            essential: true,
        });
    }, [map, pegmanOnMap, removePegmanFromMap]);

    // Handle mouse/touch down - start drag
    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        e.preventDefault();
        const pegman = pegmanRef.current;
        if (!pegman) return;

        dragState.current.isDragging = true;
        dragState.current.startX = e.clientX;
        dragState.current.startY = e.clientY;
        dragState.current.lastX = 0;

        // Show initial drag state (4th row of runway-3x.png) - slightly larger
        pegman.style.backgroundImage = `url(${PEGMAN_SPRITE})`;
        pegman.style.backgroundSize = '50px';
        pegman.style.backgroundPosition = '-9px -123px'; // 4th row
        pegman.style.width = '32px';
        pegman.style.height = '50px';
        pegman.style.cursor = 'grabbing';

        pegman.setPointerCapture(e.pointerId);

        // Change map cursor
        if (map) {
            map.getCanvas().style.cursor = 'crosshair';
        }
    }, [map]);

    // Handle pointer move during drag
    const handlePointerMove = useCallback((e: React.PointerEvent) => {
        if (!dragState.current.isDragging) return;
        const pegman = pegmanRef.current;
        if (!pegman) return;

        const dx = e.clientX - dragState.current.startX;
        const dy = e.clientY - dragState.current.startY;

        // Switch to dropping sprite once moving (larger, more dynamic)
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            pegman.style.backgroundImage = `url(${PEGMAN_DRAGGING})`;
            pegman.style.backgroundSize = SPRITE_DRAGGING.size;
            pegman.style.backgroundPosition = SPRITE_DRAGGING.position;
            pegman.style.width = '55px';
            pegman.style.height = '70px';
        }

        // Calculate rotation based on horizontal movement velocity (delta from lastX)
        const velocity = dx - dragState.current.lastX;
        const rotation = Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, velocity));

        // Apply rotation via CSS variable
        pegman.style.setProperty('--r', `${rotation}deg`);

        // Animate position
        pegman.animate(
            { translate: `${dx}px ${dy}px` },
            { duration: 100, fill: 'forwards' }
        );

        // Reset rotation after inactivity
        if (dragState.current.inactivityTimeout) {
            clearTimeout(dragState.current.inactivityTimeout);
        }
        dragState.current.inactivityTimeout = setTimeout(() => {
            dragState.current.lastX = dx;
            pegman.style.setProperty('--r', '0deg');
        }, INACTIVITY_DELAY);
    }, []);

    // Handle pointer up - end drag
    const handlePointerUp = useCallback((e: React.PointerEvent) => {
        if (!dragState.current.isDragging) return;
        const pegman = pegmanRef.current;
        if (!pegman) return;

        dragState.current.isDragging = false;
        pegman.releasePointerCapture(e.pointerId);

        // Reset to initial sprite (larger)
        pegman.style.backgroundImage = `url(${PEGMAN_SPRITE})`;
        pegman.style.backgroundSize = SPRITE_NORMAL.size;
        pegman.style.backgroundPosition = SPRITE_NORMAL.position;
        pegman.style.width = '23px';
        pegman.style.height = '35px';
        pegman.style.cursor = 'grab';

        // Reset rotation
        pegman.style.setProperty('--r', '0deg');

        // Animate back to original position
        pegman.animate(
            { translate: '0px 0px' },
            { duration: 400, fill: 'forwards', easing: 'ease-out' }
        );

        // Reset cursor
        if (map) {
            map.getCanvas().style.cursor = '';
        }

        // Clear timeout
        if (dragState.current.inactivityTimeout) {
            clearTimeout(dragState.current.inactivityTimeout);
        }
        dragState.current.lastX = 0;

        // Check if dropped on map
        const mapCanvas = map?.getCanvas();
        if (mapCanvas) {
            const rect = mapCanvas.getBoundingClientRect();
            const isOverMap =
                e.clientX >= rect.left &&
                e.clientX <= rect.right &&
                e.clientY >= rect.top &&
                e.clientY <= rect.bottom;

            if (isOverMap) {
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const lngLat = map!.unproject([x, y]);
                placePegmanOnMap(lngLat);
            }
        }
    }, [map, placePegmanOnMap]);

    // Handle hover state
    const handleMouseEnter = useCallback(() => {
        if (dragState.current.isDragging || pegmanOnMap) return;
        setIsHovering(true);
        const pegman = pegmanRef.current;
        if (pegman) {
            pegman.style.backgroundPosition = SPRITE_HOVER.position;
        }
    }, [pegmanOnMap]);

    const handleMouseLeave = useCallback(() => {
        if (dragState.current.isDragging || pegmanOnMap) return;
        setIsHovering(false);
        const pegman = pegmanRef.current;
        if (pegman) {
            pegman.style.backgroundPosition = SPRITE_NORMAL.position;
        }
    }, [pegmanOnMap]);

    // Click on map to move pegman (when pegman is already placed)
    useEffect(() => {
        if (!map || !pegmanOnMap) return;

        const handleMapClick = (e: mapboxgl.MapMouseEvent) => {
            // Don't move if clicking on the pegman marker itself
            const target = e.originalEvent.target as HTMLElement;
            if (target.closest('.pegman-on-map')) return;

            // Move pegman to new location
            pegmanOnMap.marker.setLngLat(e.lngLat);
            setPegmanOnMap(prev => prev ? { ...prev, lngLat: e.lngLat } : null);

            // Fly to new location (always recenter)
            map.flyTo({
                center: e.lngLat,
                zoom: 18,
                pitch: 75,
                duration: 800,
            });
        };

        map.on('click', handleMapClick);
        return () => {
            map.off('click', handleMapClick);
        };
    }, [map, pegmanOnMap]);

    // Determine which sprite to show
    const currentSprite = pegmanOnMap ? SPRITE_EMPTY : SPRITE_NORMAL;

    return (
        <div
            ref={containerRef}
            className="pegman-container"
            onMouseEnter={pegmanOnMap ? undefined : handleMouseEnter}
            onMouseLeave={pegmanOnMap ? undefined : handleMouseLeave}
            style={{
                position: 'absolute',
                bottom: 235, // Above reset button + nav controls; matches the 10px gap between Mapbox ctrl groups
                left: 10,
                backgroundColor: '#fff',
                width: 44,
                height: 44,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: 4,
                boxShadow: '0 0 0 2px rgba(0,0,0,0.1)',
                zIndex: 10,
                overflow: 'visible', // Allow pegman to render outside button when dragging
            }}
        >
            <div
                ref={pegmanRef}
                className="pegman"
                onPointerDown={pegmanOnMap ? undefined : handlePointerDown}
                onPointerMove={pegmanOnMap ? undefined : handlePointerMove}
                onPointerUp={pegmanOnMap ? undefined : handlePointerUp}
                onPointerCancel={pegmanOnMap ? undefined : handlePointerUp}
                style={{
                    width: 23,
                    height: 35,
                    backgroundImage: `url(${PEGMAN_SPRITE})`,
                    backgroundSize: currentSprite.size,
                    backgroundPosition: currentSprite.position,
                    backgroundRepeat: 'no-repeat',
                    rotate: 'var(--r, 0deg)',
                    transformOrigin: '50% 0%',
                    transition: 'rotate 200ms',
                    cursor: pegmanOnMap ? 'default' : 'grab',
                    touchAction: 'none',
                    pointerEvents: pegmanOnMap ? 'none' : 'auto',
                }}
                title={pegmanOnMap ? "Pegman is on map" : "Drag Pegman onto map"}
            />
        </div>
    );
});

Pegman.displayName = 'Pegman';

export default Pegman;
