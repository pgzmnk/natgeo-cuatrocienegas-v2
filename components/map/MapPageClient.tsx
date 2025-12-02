"use client";

import React, { useState } from "react";
import { MapboxIndex } from "@/components/map/MapboxIndex";
import ArticleSidebar from "@/components/map/ArticleSidebar";
import type { ArticlePostDocument } from "@/prismicio-types";
import { SimpleLocale } from "@/i18n";

interface MapPageClientProps {
    articles: ArticlePostDocument[];
    lang: SimpleLocale;
}

export const MapPageClient: React.FC<MapPageClientProps> = ({ articles, lang }) => {
    const [selectedArticle, setSelectedArticle] = useState<ArticlePostDocument | null>(null);

    const handleSelectArticle = (article: ArticlePostDocument) => {
        setSelectedArticle(article);
    };

    const handleMapInteraction = (enabled: boolean) => {
        // Handle map interaction state if needed
    };

    const handleClearSelection = () => {
        setSelectedArticle(null);
    };

    return (
        <div
            className="w-full flex flex-col relative bg-black/90 overflow-hidden"
            style={{
                height: "var(--app-height, 100vh)",
                minHeight: "-webkit-fill-available",
                touchAction: "pan-x pan-y pinch-zoom",
                padding: "8px",
                paddingTop: "max(8px, env(safe-area-inset-top))",
                paddingBottom: "max(8px, env(safe-area-inset-bottom))",
                paddingLeft: "max(8px, env(safe-area-inset-left))",
                paddingRight: "max(8px, env(safe-area-inset-right))",
            }}
        >
            {/* Map Container with rounded frame */}
            <div
                className="relative w-full h-full rounded-lg overflow-hidden border border-white/20 shadow-2xl"
                style={{ touchAction: "auto" }}
            >
                <MapboxIndex />

                <ArticleSidebar
                    articles={articles}
                    selectedArticle={selectedArticle}
                    onSelectArticle={handleSelectArticle}
                    onMapInteraction={handleMapInteraction}
                    onClearSelection={handleClearSelection}
                    lang={lang}
                />
            </div>
        </div>
    );
};

export default MapPageClient;
