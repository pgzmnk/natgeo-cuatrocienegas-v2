"use client";

import React, { useState, useMemo, useCallback } from "react";
import { MapboxIndex } from "@/components/map/MapboxIndex";
import ArticleSidebar from "@/components/map/ArticleSidebar";
import type { ArticlePostDocument } from "@/prismicio-types";
import { SimpleLocale } from "@/i18n";
import { articlesToLocations } from "@/utils/articleToLocation";
import type { LocationData } from "./types";

interface MapPageClientProps {
    articles: ArticlePostDocument[];
    lang: SimpleLocale;
}

export const MapPageClient: React.FC<MapPageClientProps> = ({ articles, lang }) => {
    const [selectedArticle, setSelectedArticle] = useState<ArticlePostDocument | null>(null);
    const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

    // Transform articles to location data for the map
    const locations = useMemo(() => {
        return articlesToLocations(articles, lang);
    }, [articles, lang]);

    // Handle article selection from sidebar
    const handleSelectArticle = useCallback((article: ArticlePostDocument) => {
        setSelectedArticle(article);

        // Find corresponding location and select it
        const location = locations.find(loc => loc.id === article.id);
        if (location) {
            setSelectedLocation(location);
        }
    }, [locations]);

    // Handle location selection from map markers
    const handleLocationSelect = useCallback((location: LocationData) => {
        setSelectedLocation(location);

        // Find corresponding article and select it
        const article = articles.find(a => a.id === location.id);
        if (article) {
            setSelectedArticle(article);
        }
    }, [articles]);

    const handleMapInteraction = useCallback((enabled: boolean) => {
        // Handle map interaction state if needed
    }, []);

    const handleClearSelection = useCallback(() => {
        setSelectedArticle(null);
        setSelectedLocation(null);
    }, []);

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
                <MapboxIndex
                    locations={locations}
                    selectedLocation={selectedLocation}
                    onLocationSelect={handleLocationSelect}
                />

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
