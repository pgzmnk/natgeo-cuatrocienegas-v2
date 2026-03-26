import tilesets from "@/public/tilesets.json";
import Viewer3D from "./Viewer3D";

interface PageProps {
    searchParams: Promise<{ tileset?: string }>;
}

export default async function TilesetViewerPage({ searchParams }: PageProps) {
    const { tileset: tilesetId } = await searchParams;

    const entry = tilesetId
        ? tilesets.find((t) => t.id === tilesetId && t.hide !== true)
        : null;

    if (!entry || !("url" in entry) || !entry.url) {
        return (
            <div
                style={{
                    width: "100dvw",
                    height: "100dvh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#fff",
                    fontFamily: "sans-serif",
                    color: "#999",
                    fontSize: "14px",
                }}
            >
                {tilesetId ? `Unknown tileset: "${tilesetId}"` : "No tileset specified"}
            </div>
        );
    }

    return (
        <div style={{ width: "100dvw", height: "100dvh", overflow: "hidden" }}>
            <Viewer3D url={entry.url} />
        </div>
    );
}
