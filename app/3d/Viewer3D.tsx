"use client";

import { useEffect, useRef } from "react";

interface Props {
    url: string;
}

export default function Viewer3D({ url }: Props) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        let animId: number;
        let disposed = false;

        (async () => {
            const [
                THREE,
                { OrbitControls },
                { ViewHelper },
                { TilesRenderer },
                { GLTFExtensionsPlugin },
                { DRACOLoader },
                { ReorientationPlugin },
            ] = await Promise.all([
                import("three"),
                import("three/examples/jsm/controls/OrbitControls.js"),
                import("three/examples/jsm/helpers/ViewHelper.js"),
                import("3d-tiles-renderer"),
                import("3d-tiles-renderer/src/three/plugins/GLTFExtensionsPlugin.js"),
                import("three/examples/jsm/loaders/DRACOLoader.js"),
                import("3d-tiles-renderer/src/three/plugins/ReorientationPlugin.js"),
            ]);

            if (disposed) return;

            // --- Renderer ---
            const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
            renderer.setPixelRatio(window.devicePixelRatio);
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.autoClear = false;

            // --- Scene ---
            const scene = new THREE.Scene();

            // Dark futuristic background gradient
            const bgCanvas = document.createElement("canvas");
            bgCanvas.width = 2;
            bgCanvas.height = 512;
            const bgCtx = bgCanvas.getContext("2d")!;
            const bgGrad = bgCtx.createLinearGradient(0, 0, 0, 512);
            bgGrad.addColorStop(0.0, "#060d1a");
            bgGrad.addColorStop(0.6, "#030810");
            bgGrad.addColorStop(1.0, "#020508");
            bgCtx.fillStyle = bgGrad;
            bgCtx.fillRect(0, 0, 2, 512);
            const bgTex = new THREE.CanvasTexture(bgCanvas);
            scene.background = bgTex;

            // --- Camera ---
            const camera = new THREE.PerspectiveCamera(
                45,
                window.innerWidth / window.innerHeight,
                0.1,
                100_000
            );
            camera.position.set(0, 200, 500);

            // --- Lights ---
            scene.add(new THREE.AmbientLight(0x8ab0d0, 0.7));
            const keyLight = new THREE.DirectionalLight(0xc0d8f0, 2.0);
            keyLight.position.set(-200, 400, 300);
            scene.add(keyLight);
            const rimLight = new THREE.DirectionalLight(0x2040a0, 0.5);
            rimLight.position.set(200, -100, -300);
            scene.add(rimLight);

            // --- Ground: dark base + dense square GridHelper ---
            const basePlane = new THREE.Mesh(
                new THREE.PlaneGeometry(1, 1),
                new THREE.MeshBasicMaterial({ color: 0x04090f, depthWrite: false })
            );
            basePlane.rotation.x = -Math.PI / 2;
            basePlane.renderOrder = -2;
            scene.add(basePlane);

            // GridHelper produces strict square lines (no diagonals unlike WireframeGeometry)
            // Recreated after tileset load when we know radius; placeholder for now
            let gridHelper: InstanceType<typeof THREE.GridHelper> | null = null;

            // --- OrbitControls ---
            const controls = new OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.08;
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.4;
            controls.minDistance = 0.1;

            // Stop auto-rotation permanently on first user drag
            controls.addEventListener("start", () => {
                controls.autoRotate = false;
            });

            // --- ViewHelper (axes gizmo, bottom-left) ---
            const viewHelper = new ViewHelper(camera, renderer.domElement);
            viewHelper.center = controls.target;

            const onPointerUp = (e: PointerEvent) => viewHelper.handleClick(e);
            renderer.domElement.addEventListener("pointerup", onPointerUp);

            // --- 3D Tiles ---
            const dracoLoader = new DRACOLoader();
            dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");

            const tiles = new TilesRenderer(url);
            tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader }));
            tiles.registerPlugin(new ReorientationPlugin({ recenter: true }));
            tiles.setCamera(camera);
            tiles.setResolutionFromRenderer(camera, renderer);
            scene.add(tiles.group);

            tiles.addEventListener("load-tile-set", () => {
                const sphere = new THREE.Sphere();
                if (!tiles.getBoundingSphere(sphere)) return;

                const r = sphere.radius;

                // Scale base plane
                basePlane.scale.setScalar(r * 8);
                basePlane.position.y = -r * 0.02;

                // Dense square grid — GridHelper gives clean orthogonal lines
                if (gridHelper) scene.remove(gridHelper);
                const gridSize = r * 8;
                const divisions = 120;
                gridHelper = new THREE.GridHelper(gridSize, divisions, 0x1a3050, 0x0e1e30);
                gridHelper.position.y = -r * 0.015;
                scene.add(gridHelper);

                // Camera: zoomed in close but offset sideways so rotating is natural
                camera.far = r * 200;
                camera.position.set(r * 0.25, r * 0.12, r * 0.22);
                camera.updateProjectionMatrix();

                controls.target.set(0, 0, 0);
                controls.update();
            });

            // --- Resize ---
            const onResize = () => {
                camera.aspect = window.innerWidth / window.innerHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(window.innerWidth, window.innerHeight);
                tiles.setResolutionFromRenderer(camera, renderer);
            };
            window.addEventListener("resize", onResize);

            // --- Animation loop ---
            const animate = () => {
                animId = requestAnimationFrame(animate);
                controls.update();
                tiles.update();

                // Dynamically adjust near plane — prevents clipping when zoomed in close
                const dist = camera.position.distanceTo(controls.target);
                const newNear = Math.max(0.01, dist * 0.005);
                if (Math.abs(camera.near - newNear) / newNear > 0.05) {
                    camera.near = newNear;
                    camera.updateProjectionMatrix();
                }

                renderer.clear();
                renderer.render(scene, camera);
                viewHelper.render(renderer);
            };
            animate();

            const cleanup = () => {
                cancelAnimationFrame(animId);
                window.removeEventListener("resize", onResize);
                renderer.domElement.removeEventListener("pointerup", onPointerUp);
                controls.dispose();
                tiles.dispose();
                dracoLoader.dispose();
                bgTex.dispose();
                renderer.dispose();
            };

            if (disposed) {
                cleanup();
            } else {
                (canvas as HTMLCanvasElement & { __cleanup?: () => void }).__cleanup = cleanup;
            }
        })();

        return () => {
            disposed = true;
            cancelAnimationFrame(animId);
            const cleanup = (canvas as HTMLCanvasElement & { __cleanup?: () => void }).__cleanup;
            cleanup?.();
        };
    }, [url]);

    return (
        <canvas
            ref={canvasRef}
            style={{ width: "100dvw", height: "100dvh", display: "block" }}
        />
    );
}
