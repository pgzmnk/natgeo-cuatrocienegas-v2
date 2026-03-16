'use client';

import React, { useEffect, useRef, useState } from 'react';
import ArticleListItem from './ArticleListItem';
import type { ArticlePostDocument } from '@/prismicio-types';
import { getLocalizedSection } from '@/utils/documentType';
import { SimpleLocale } from '@/i18n';

interface ArticleSidebarProps {
    articles: ArticlePostDocument[];
    selectedArticle: ArticlePostDocument | null;
    onSelectArticle: (article: ArticlePostDocument) => void;
    onOpenDrawer: (slug: string) => void;
    onMapInteraction: (enabled: boolean) => void;
    onClearSelection: () => void;
    lang: SimpleLocale;
}

const ArticleSidebar: React.FC<ArticleSidebarProps> = ({
    articles,
    selectedArticle,
    onSelectArticle,
    onOpenDrawer,
    onMapInteraction,
    onClearSelection,
    lang
}) => {
    const scrollContainer = useRef<HTMLDivElement>(null);
    const [isMinimized, setIsMinimized] = useState(false);

    const section = getLocalizedSection("articles", lang);

    // Handle toggle minimize
    const handleToggleMinimize = () => {
        if (!isMinimized) {
            // When minimizing, clear the selection
            onClearSelection();
        }
        setIsMinimized(!isMinimized);
    };

    // Handle article selection
    const handleSelectArticle = (article: ArticlePostDocument) => {
        // If minimized, expand first
        if (isMinimized) {
            setIsMinimized(false);
        }
        onSelectArticle(article);
    };

    // Auto-expand when an article is selected (e.g., from map marker click)
    useEffect(() => {
        if (selectedArticle && isMinimized) {
            setIsMinimized(false);
        }
    }, [selectedArticle, isMinimized]);

    // Add custom scrollbar styles
    useEffect(() => {
        const style = document.createElement('style');
        style.textContent = `
            .custom-scrollbar::-webkit-scrollbar {
                width: 6px;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
                background: rgba(255, 255, 255, 0.05);
                border-radius: 3px;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
                background: rgba(255, 255, 255, 0.2);
                border-radius: 3px;
                transition: background 0.2s;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                background: rgba(255, 255, 255, 0.3);
            }
            /* Firefox */
            .custom-scrollbar {
                scrollbar-width: thin;
                scrollbar-color: rgba(255, 255, 255, 0.2) rgba(255, 255, 255, 0.05);
            }
        `;
        document.head.appendChild(style);

        return () => {
            document.head.removeChild(style);
        };
    }, []);

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    return (
        <div
            className={`absolute bottom-0 left-0 right-0 md:left-6 md:top-6 md:bottom-auto md:right-auto md:w-80 bg-black/80 backdrop-blur-md rounded-t-xl md:rounded-xl border-t border-white/10 md:border shadow-2xl flex flex-col z-[10000] transition-all duration-300 ${isMinimized
                ? 'h-auto'
                : 'h-1/3 landscape:h-[60%] md:h-96 md:landscape:h-96'
                }`}
            onMouseEnter={() => !isMobile && onMapInteraction(false)}
            onMouseLeave={() => !isMobile && onMapInteraction(true)}
        >
            <div className={`p-3 md:p-4 flex-shrink-0 flex items-center justify-between ${isMinimized ? '' : 'border-b border-white/10'
                }`}>
                <h2 className="font-poppins text-lg md:text-xl font-bold text-[var(--color-pink)]">Cuatro Ciénegas</h2>
                <div className="bg-white/20 backdrop-blur-md rounded-xl border border-white/30 shadow-lg shadow-white/10">
                    <button
                        onClick={handleToggleMinimize}
                        className="flex items-center justify-center w-12 h-12 text-white rounded-xl hover:bg-white/10 transition-all duration-200 cursor-pointer"
                        aria-label={isMinimized ? "Expand list" : "Collapse list"}
                        type="button"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className={`w-5 h-5 transition-transform duration-200 pointer-events-none ${isMinimized ? 'rotate-180' : ''}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                </div>
            </div>
            {!isMinimized && (
                <div
                    ref={scrollContainer}
                    className="flex-1 overflow-y-auto p-3 md:p-4 custom-scrollbar min-h-0 relative transition-all duration-300 opacity-100 z-10"
                    style={{
                        WebkitOverflowScrolling: 'touch',
                        overscrollBehavior: 'contain',
                        pointerEvents: 'auto',
                        touchAction: 'pan-y'
                    }}
                    onWheel={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        if (scrollContainer.current) {
                            scrollContainer.current.scrollTop += e.deltaY;
                        }
                    }}
                >
                    <div className="space-y-2 md:space-y-3 pb-0 md:pb-4">
                        {[...articles].reverse().map((article) => (
                            <ArticleListItem
                                key={article.id}
                                article={article}
                                isSelected={selectedArticle?.id === article.id}
                                onSelect={handleSelectArticle}
                                onOpenDrawer={onOpenDrawer}
                                scrollContainer={scrollContainer}
                                isMinimized={isMinimized}
                                articleUrl={`/${lang}/${section}/${article.uid}`}
                            />
                        ))}
                        {/* Spacer to prevent articles from being hidden behind legend on mobile */}
                        <div className="h-20 md:h-0" />
                    </div>
                </div>
            )}
            {/* Legend at bottom */}
            {!isMinimized && (
                <div className="flex-shrink-0 border-t border-white/20 pt-3 md:pt-4 px-3 md:px-4 pb-3 md:pb-4 relative z-0 pointer-events-auto">
                    <div className="flex flex-row gap-2.5 md:gap-4">
                        {/* Article locations */}
                        <div className="flex items-center gap-2.5">
                            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#FFCC00] border-2 border-white shadow-sm"></div>
                            <span className="font-poppins text-[10px] md:text-xs text-white/50">Story Locations</span>
                        </div>
                        {/* Road line */}
                        <div className="flex items-center gap-2.5">
                            <svg className="flex-shrink-0 w-8 h-2" viewBox="0 0 32 8" preserveAspectRatio="none">
                                <line
                                    x1="0"
                                    y1="4"
                                    x2="32"
                                    y2="4"
                                    stroke="#C93535"
                                    strokeWidth="8"
                                    strokeOpacity="0.6"
                                    strokeDasharray="3 2"
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span className="font-poppins text-[10px] md:text-xs text-white/50">Weaving Roads</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ArticleSidebar;
