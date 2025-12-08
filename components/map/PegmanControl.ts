import mapboxgl from "mapbox-gl";

const PEGMAN_SPRITE_URL = 'https://maps.gstatic.com/tactile/pegman_v3/default/runway-2x.png';

/**
 * Custom Pegman Control for Mapbox GL
 * Behaves like Google Maps Street View pegman:
 * - Drag & drop onto map
 * - Click to activate placement mode
 * - Catapult to new locations by clicking on the map
 * - 4 sprite states: Normal, On Map, Blank, Dragging
 */
export class PegmanControl implements mapboxgl.IControl {
    private container: HTMLDivElement | null = null;
    private map: mapboxgl.Map | null = null;
    private button: HTMLButtonElement | null = null;
    private img: HTMLImageElement | null = null;
    private imgWrapper: HTMLDivElement | null = null;
    private isActive: boolean = false;
    private pegmanMarker: mapboxgl.Marker | null = null;
    private pegmanElement: HTMLDivElement | null = null;
    private mapClickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;
    private catapultClickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;
    private dragImage: HTMLImageElement | null = null;
    private dragWrapper: HTMLDivElement | null = null;
    private isDragging: boolean = false;
    private isCatapulting: boolean = false;

    onAdd(map: mapboxgl.Map): HTMLElement {
        this.map = map;
        this.container = document.createElement('div');
        this.container.className = 'mapboxgl-ctrl mapboxgl-ctrl-group';

        this.button = document.createElement('button');
        this.button.type = 'button';
        this.button.title = 'Drop Pegman on map';
        this.button.setAttribute('aria-label', 'Drop Pegman on map');
        this.button.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            width: 29px;
            height: 29px;
            cursor: grab;
            padding: 0;
            overflow: hidden;
            position: relative;
        `;

        // Container to clip the sprite (4 states stacked vertically)
        // State 1 (top): Normal, State 2: On map, State 3: Blank, State 4 (bottom): Dragging
        this.imgWrapper = document.createElement('div');
        this.imgWrapper.style.cssText = `
            width: 24px;
            height: 24px;
            overflow: hidden;
            position: relative;
            transition: transform 0.2s ease;
        `;

        this.img = document.createElement('img');
        this.img.src = PEGMAN_SPRITE_URL;
        this.img.alt = 'Pegman';
        this.img.style.cssText = `
            width: 24px;
            height: auto;
            position: absolute;
            top: 0;
            left: 0;
            pointer-events: none;
            transition: top 0.15s ease;
        `;

        this.imgWrapper.appendChild(this.img);
        this.button.appendChild(this.imgWrapper);

        // Hover to show 4th state (tilted)
        this.button.addEventListener('mouseenter', () => {
            if (!this.isDragging && !this.isActive && this.img) {
                this.img.style.top = '-72px'; // 4th state
            }
        });

        this.button.addEventListener('mouseleave', () => {
            if (!this.isDragging && !this.isActive && this.img) {
                // Return to appropriate state: 3rd if pegman on map, 1st otherwise
                this.img.style.top = this.pegmanMarker ? '-48px' : '0';
            }
        });

        // Click to toggle mode
        this.button.addEventListener('click', () => {
            if (!this.isDragging) {
                this.toggleActive();
            }
        });

        // Drag functionality
        this.button.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.startDrag(e.clientX, e.clientY);
        });

        this.button.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            this.startDrag(touch.clientX, touch.clientY);
        }, { passive: false });

        this.container.appendChild(this.button);
        return this.container;
    }

    private startDrag(startX: number, startY: number): void {
        if (!this.map) return;

        // Create drag wrapper with clipping for sprite - show 4th state (dragging)
        this.dragWrapper = document.createElement('div');
        this.dragWrapper.style.cssText = `
            position: fixed;
            width: 36px;
            height: 36px;
            overflow: hidden;
            pointer-events: none;
            z-index: 10000;
            transform: translate(-50%, -100%) rotate(-15deg);
            filter: drop-shadow(2px 4px 4px rgba(0,0,0,0.4));
            transition: transform 0.1s ease;
        `;

        this.dragImage = document.createElement('img');
        this.dragImage.src = PEGMAN_SPRITE_URL;
        this.dragImage.style.cssText = `
            width: 36px;
            height: auto;
            position: absolute;
            top: -108px;
            left: 0;
        `;

        this.dragWrapper.appendChild(this.dragImage);
        document.body.appendChild(this.dragWrapper);
        this.dragWrapper.style.left = `${startX}px`;
        this.dragWrapper.style.top = `${startY}px`;

        // Show 4th state (dragging) on button while dragging
        if (this.img) {
            this.img.style.top = '-72px'; // 4th state = 3 * 24px
        }
        if (this.imgWrapper) {
            this.imgWrapper.style.opacity = '0.5';
        }

        this.isDragging = true;

        // Change map cursor
        this.map.getCanvas().style.cursor = 'crosshair';

        const onMove = (clientX: number, clientY: number) => {
            if (this.dragWrapper) {
                this.dragWrapper.style.left = `${clientX}px`;
                this.dragWrapper.style.top = `${clientY}px`;

                // Check if over map
                const mapCanvas = this.map?.getCanvas();
                if (mapCanvas) {
                    const rect = mapCanvas.getBoundingClientRect();
                    const isOverMap = clientX >= rect.left && clientX <= rect.right &&
                        clientY >= rect.top && clientY <= rect.bottom;
                    this.dragWrapper.style.transform = isOverMap
                        ? 'translate(-50%, -100%) rotate(0deg) scale(1.2)'
                        : 'translate(-50%, -100%) rotate(-15deg)';
                }
            }
        };

        const onMouseMove = (e: MouseEvent) => onMove(e.clientX, e.clientY);
        const onTouchMove = (e: TouchEvent) => {
            const touch = e.touches[0];
            onMove(touch.clientX, touch.clientY);
        };

        const onEnd = (clientX: number, clientY: number) => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.removeEventListener('touchmove', onTouchMove);
            document.removeEventListener('touchend', onTouchEnd);

            // Reset button image - back to 1st state (or 3rd if pegman is on map)
            if (this.img) {
                this.img.style.top = this.pegmanMarker ? '-48px' : '0'; // 3rd state if on map, else 1st
            }
            if (this.imgWrapper) {
                this.imgWrapper.style.opacity = '1';
            }

            // Remove drag wrapper and image
            if (this.dragWrapper) {
                this.dragWrapper.remove();
                this.dragWrapper = null;
                this.dragImage = null;
            }

            // Reset cursor
            if (this.map) {
                this.map.getCanvas().style.cursor = '';
            }

            // Check if dropped on map
            const mapCanvas = this.map?.getCanvas();
            if (mapCanvas && this.map) {
                const rect = mapCanvas.getBoundingClientRect();
                const isOverMap = clientX >= rect.left && clientX <= rect.right &&
                    clientY >= rect.top && clientY <= rect.bottom;

                if (isOverMap) {
                    const x = clientX - rect.left;
                    const y = clientY - rect.top;
                    const lngLat = this.map.unproject([x, y]);
                    this.placePegman(lngLat);
                }
            }

            // Reset dragging flag after a small delay to prevent click from firing
            setTimeout(() => {
                this.isDragging = false;
            }, 100);
        };

        const onMouseUp = (e: MouseEvent) => onEnd(e.clientX, e.clientY);
        const onTouchEnd = (e: TouchEvent) => {
            const touch = e.changedTouches[0];
            onEnd(touch.clientX, touch.clientY);
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        document.addEventListener('touchmove', onTouchMove, { passive: false });
        document.addEventListener('touchend', onTouchEnd);
    }

    private toggleActive(): void {
        this.isActive = !this.isActive;

        if (this.isActive) {
            // Activate pegman mode - show 4th state (dragging)
            if (this.img) {
                this.img.style.top = '-72px'; // 4th state
            }
            if (this.button) {
                this.button.style.background = 'rgba(66, 133, 244, 0.2)';
                this.button.style.boxShadow = 'inset 0 0 0 2px #4285f4';
            }

            // Change cursor on map
            if (this.map) {
                this.map.getCanvas().style.cursor = 'crosshair';

                // Add click handler to place pegman
                this.mapClickHandler = (e: mapboxgl.MapMouseEvent) => {
                    this.placePegman(e.lngLat);
                    this.deactivate();
                };
                this.map.on('click', this.mapClickHandler);
            }
        } else {
            this.deactivate();
        }
    }

    private deactivate(): void {
        this.isActive = false;

        // Reset to appropriate state: 3rd (blank) if pegman on map, 1st (normal) otherwise
        if (this.img) {
            this.img.style.top = this.pegmanMarker ? '-48px' : '0';
        }
        if (this.button) {
            this.button.style.background = '';
            this.button.style.boxShadow = '';
        }

        if (this.map) {
            this.map.getCanvas().style.cursor = '';
            if (this.mapClickHandler) {
                this.map.off('click', this.mapClickHandler);
                this.mapClickHandler = null;
            }
        }
    }

    private placePegman(lngLat: mapboxgl.LngLat, animate: boolean = true): void {
        if (!this.map) return;

        // Remove existing pegman marker and catapult handler
        if (this.pegmanMarker) {
            this.pegmanMarker.remove();
        }
        if (this.catapultClickHandler && this.map) {
            this.map.off('click', this.catapultClickHandler);
        }

        // Create pegman marker element - show 2nd state (on map) - 4x size (160px)
        const el = document.createElement('div');
        el.className = 'pegman-marker';
        this.pegmanElement = el;
        el.innerHTML = `
            <div class="pegman-inner" style="
                position: relative;
                width: 160px;
                height: 200px;
                cursor: pointer;
                transition: transform 0.1s ease;
            ">
                <div class="pegman-sprite" style="
                    width: 160px;
                    height: 160px;
                    overflow: hidden;
                    filter: drop-shadow(4px 8px 12px rgba(0,0,0,0.5));
                    animation: pegmanBounce 0.3s ease-out;
                ">
                    <img 
                        src="${PEGMAN_SPRITE_URL}" 
                        alt="Pegman"
                        style="
                            width: 160px;
                            height: auto;
                            display: block;
                            position: relative;
                            top: -160px;
                        "
                    />
                </div>
                <div style="
                    position: absolute;
                    bottom: -8px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 64px;
                    height: 24px;
                    background: radial-gradient(ellipse, rgba(0,0,0,0.35) 0%, transparent 70%);
                "></div>
            </div>
        `;

        // Add animations
        this.injectAnimations();

        // Double-click to remove pegman and reset button to 1st state
        el.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            if (this.pegmanMarker) {
                this.pegmanMarker.remove();
                this.pegmanMarker = null;
                this.pegmanElement = null;
                // Remove catapult handler
                if (this.catapultClickHandler && this.map) {
                    this.map.off('click', this.catapultClickHandler);
                    this.catapultClickHandler = null;
                }
                // Reset button to 1st state (normal)
                if (this.img) {
                    this.img.style.top = '0';
                }
            }
        });

        // Create marker
        this.pegmanMarker = new mapboxgl.Marker({
            element: el,
            anchor: 'bottom',
            draggable: true
        })
            .setLngLat(lngLat)
            .addTo(this.map);

        // Set button to 3rd state (blank) since pegman is now on map
        if (this.img) {
            this.img.style.top = '-48px'; // 3rd state = 2 * 24px
        }

        // Add catapult click handler - click anywhere to catapult pegman there
        this.catapultClickHandler = (e: mapboxgl.MapMouseEvent) => {
            // Don't catapult if clicking on the pegman itself
            const target = e.originalEvent.target as HTMLElement;
            if (target.closest('.pegman-marker')) return;

            this.catapultPegman(e.lngLat);
        };
        this.map.on('click', this.catapultClickHandler);

        // Immersive fly to location - zoom 18, high tilt, dramatic entrance
        if (animate) {
            this.map.flyTo({
                center: lngLat,
                zoom: 18,
                pitch: 75,
                bearing: this.map.getBearing() + 30,
                duration: 1500,
                essential: true
            });
        }
    }

    private injectAnimations(): void {
        if (document.getElementById('pegman-animations')) return;

        const style = document.createElement('style');
        style.id = 'pegman-animations';
        style.textContent = `
            @keyframes pegmanBounce {
                0% { transform: translateY(-80px) scale(0.8); opacity: 0; }
                60% { transform: translateY(20px) scale(1.05); }
                100% { transform: translateY(0) scale(1); opacity: 1; }
            }
            @keyframes pegmanCatapult {
                0% { transform: translateY(0) rotate(0deg) scale(1); }
                30% { transform: translateY(-400px) rotate(-30deg) scale(0.8); }
                50% { transform: translateY(-600px) rotate(-15deg) scale(0.6); opacity: 0.8; }
                70% { transform: translateY(-400px) rotate(15deg) scale(0.7); }
                90% { transform: translateY(-80px) rotate(5deg) scale(0.9); }
                100% { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
            }
            @keyframes pegmanLand {
                0% { transform: translateY(-240px) scale(0.7); opacity: 0; }
                60% { transform: translateY(32px) scale(1.1); }
                80% { transform: translateY(-16px) scale(0.95); }
                100% { transform: translateY(0) scale(1); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    private catapultPegman(targetLngLat: mapboxgl.LngLat): void {
        if (!this.map || !this.pegmanMarker || !this.pegmanElement || this.isCatapulting) return;

        this.isCatapulting = true;
        const inner = this.pegmanElement.querySelector('.pegman-inner') as HTMLElement;

        if (inner) {
            // Launch animation
            inner.style.animation = 'pegmanCatapult 0.5s ease-out forwards';

            // Move marker to new position mid-flight
            setTimeout(() => {
                if (this.pegmanMarker) {
                    this.pegmanMarker.setLngLat(targetLngLat);
                }
            }, 250);

            // Landing animation
            setTimeout(() => {
                if (inner) {
                    inner.style.animation = 'pegmanLand 0.4s ease-out forwards';
                }

                // Fly camera to new location
                if (this.map) {
                    this.map.flyTo({
                        center: targetLngLat,
                        zoom: 18,
                        pitch: 75,
                        bearing: this.map.getBearing(),
                        duration: 800,
                        essential: true
                    });
                }

                setTimeout(() => {
                    if (inner) {
                        inner.style.animation = '';
                    }
                    this.isCatapulting = false;
                }, 400);
            }, 500);
        }
    }

    /** Public method to remove pegman (called by reset button) */
    public removePegman(): void {
        if (this.pegmanMarker) {
            this.pegmanMarker.remove();
            this.pegmanMarker = null;
            this.pegmanElement = null;
        }
        if (this.catapultClickHandler && this.map) {
            this.map.off('click', this.catapultClickHandler);
            this.catapultClickHandler = null;
        }
        // Reset button to 1st state (normal)
        if (this.img) {
            this.img.style.top = '0';
        }
        this.isCatapulting = false;
    }

    onRemove(): void {
        if (this.mapClickHandler && this.map) {
            this.map.off('click', this.mapClickHandler);
        }
        if (this.catapultClickHandler && this.map) {
            this.map.off('click', this.catapultClickHandler);
        }
        if (this.pegmanMarker) {
            this.pegmanMarker.remove();
        }
        if (this.dragWrapper) {
            this.dragWrapper.remove();
        }
        this.container?.remove();
        this.map = null;
    }
}

export default PegmanControl;

