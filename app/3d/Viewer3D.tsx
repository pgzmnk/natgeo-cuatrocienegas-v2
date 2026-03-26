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
            const [THREE, { OrbitControls }, { TilesRenderer }, { GLTFExtensionsPlugin }, { DRACOLoader }] = await Promise.all([
                import("three"),
                import("three/examples/jsm/controls/OrbitControls.js"),
                import("3d-tiles-renderer"),
                import("3d-tiles-renderer/src/three/plugins/GLTFExtensionsPlugin.js"),
                import("three/examples/jsm/loaders/DRACOLoader.js"),
            ]);

            if (disposed) return;

            // --- Renderer ---
            const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
            renderer.setPixelRatio(window.devicePixelRatio);
            renderer.setSize(window.innerWidth, window.innerHeight);

            // --- Scene ---
            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0xffffff);

            // --- Camera ---
            const camera = new THREE.PerspectiveCamera(
                45,
                window.innerWidth / window.innerHeight,
                1,
                100_000
            );
            camera.position.set(0, 200, 500);
            camera.lookAt(0, 0, 0);

            // --- Lights ---
            scene.add(new THREE.AmbientLight(0xffffff, 1.2));
            const dir = new THREE.DirectionalLight(0xffffff, 1.8);
            dir.position.set(-200, 400, 300);
            scene.add(dir);

            // --- Ground plane (white with radial fade) ---
            const texCanvas = document.createElement("canvas");
            texCanvas.width = 256;
            texCanvas.height = 256;
            const ctx = texCanvas.getContext("2d")!;
            const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
            grad.addColorStop(0.0, "rgba(255,255,255,1)");
            grad.addColorStop(0.55, "rgba(255,255,255,0.85)");
            grad.addColorStop(1.0, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, 256, 256);

            const groundTex = new THREE.CanvasTexture(texCanvas);
            const ground = new THREE.Mesh(
                new THREE.CircleGeometry(1, 64),
                new THREE.MeshBasicMaterial({
                    map: groundTex,
                    transparent: true,
                    depthWrite: false,
                    side: THREE.DoubleSide,
                })
            );
            ground.rotation.x = -Math.PI / 2;
            ground.renderOrder = -1;
            scene.add(ground);

            // --- OrbitControls ---
            const controls = new OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.06;
            controls.autoRotate = true;
            controls.autoRotateSpeed = 0.4;

            // --- 3D Tiles ---
            const dracoLoader = new DRACOLoader();
            dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");

            const tiles = new TilesRenderer(url);
            tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader }));
            tiles.setCamera(camera);
            tiles.setResolutionFromRenderer(camera, renderer);
            scene.add(tiles.group);

            // Centre model at scene origin once root tileset is loaded
            tiles.addEventListener("load-tile-set", () => {
                const sphere = new THREE.Sphere();
                if (!tiles.getBoundingSphere(sphere)) return;

                const { center, radius } = sphere;

                // Shift the group so the bounding-sphere centre lands at origin
                tiles.group.position.set(-center.x, -center.y, -center.z);

                // Scale ground to comfortably underlay the model
                const groundRadius = radius * 3;
                ground.scale.setScalar(groundRadius);
                ground.position.set(0, -radius * 0.05, 0);

                // Reposition camera for a nice aerial angle
                camera.near = radius / 200;
                camera.far = radius * 100;
                camera.position.set(0, radius * 0.8, radius * 1.8);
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

            // --- Loop ---
            const animate = () => {
                animId = requestAnimationFrame(animate);
                controls.update();
                tiles.update();
                renderer.render(scene, camera);
            };
            animate();

            // Cleanup registration
            const cleanup = () => {
                cancelAnimationFrame(animId);
                window.removeEventListener("resize", onResize);
                controls.dispose();
                tiles.dispose();
                dracoLoader.dispose();
                renderer.dispose();
                groundTex.dispose();
            };

            // If disposed flag was set while we were awaiting, clean up immediately
            if (disposed) {
                cleanup();
            } else {
                // Store cleanup for the effect return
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
