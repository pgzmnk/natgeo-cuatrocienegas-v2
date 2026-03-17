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
    drawerOpen?: boolean;
    drawerSize?: 'inset' | 'full';
}

const HamburgerIcon = () => (
    <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="1" y1="1" x2="17" y2="1" />
        <line x1="1" y1="7" x2="17" y2="7" />
        <line x1="1" y1="13" x2="17" y2="13" />
    </svg>
);

const CloseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="2" y1="2" x2="14" y2="14" />
        <line x1="14" y1="2" x2="2" y2="14" />
    </svg>
);

const ArticleSidebar: React.FC<ArticleSidebarProps> = ({
    articles,
    selectedArticle,
    onSelectArticle,
    onOpenDrawer,
    onMapInteraction,
    onClearSelection,
    lang,
    drawerOpen = false,
    drawerSize = 'inset',
}) => {
    const scrollContainer = useRef<HTMLDivElement>(null);
    // isHoverOpen: transient — true only while mouse is inside the sidebar
    // isClickOpen: persistent — stays true until clicked again
    const [isHoverOpen, setIsHoverOpen] = useState(false);
    const [isClickOpen, setIsClickOpen] = useState(false);

    const isOpen = isHoverOpen || isClickOpen;

    const section = getLocalizedSection("articles", lang);

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    const handleMouseEnterSidebar = () => {
        if (!isMobile) {
            onMapInteraction(false);
            setIsHoverOpen(true);
        }
    };

    const handleMouseLeaveSidebar = () => {
        if (!isMobile) {
            onMapInteraction(true);
            setIsHoverOpen(false);
        }
    };

    // Click toggles the pinned-open state
    const handleToggleClick = () => {
        setIsClickOpen(prev => !prev);
    };

    // Handle article selection
    const handleSelectArticle = (article: ArticlePostDocument) => {
        if (!isOpen) {
            setIsClickOpen(true);
        }
        onSelectArticle(article);
    };

    // Auto-pin open when an article is selected from the map (e.g. marker click).
    // On mobile, skip — the article drawer is the focus surface; the sidebar stays closed.
    useEffect(() => {
        if (selectedArticle && window.innerWidth >= 768) {
            setIsClickOpen(true);
        }
    }, [selectedArticle]);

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

    // On mobile, offset the sidebar bottom so it always sits above the drawer.
    // Uses the same height values as the drawer constants (40vh inset, 80vh full).
    const mobileBottom = isMobile
        ? (drawerOpen ? (drawerSize === 'full' ? '80vh' : '40vh') : '0px')
        : undefined;

    return (
        <div
            className={`absolute bottom-0 left-0 right-0 md:left-6 md:top-6 md:bottom-auto md:right-auto bg-black/80 backdrop-blur-md rounded-t-xl md:rounded-xl border-t border-white/10 md:border shadow-2xl flex flex-col z-[10000] transition-all duration-300 pointer-events-auto ${isOpen
                ? 'h-1/3 landscape:h-[60%] md:h-96 md:landscape:h-96 md:w-80'
                : 'h-auto md:w-auto'
                }`}
            style={{ bottom: mobileBottom }}
            onMouseEnter={handleMouseEnterSidebar}
            onMouseLeave={handleMouseLeaveSidebar}
        >
            <div className={`pointer-events-auto p-2 flex-shrink-0 flex items-center gap-3 ${isOpen ? 'border-b border-white/10' : ''}`}>
                <div className="bg-white/20 backdrop-blur-md rounded-xl border border-white/30 shadow-lg shadow-white/10 flex-shrink-0">
                    <button
                        onClick={handleToggleClick}
                        className="flex items-center justify-center w-12 h-12 text-white rounded-xl hover:bg-white/10 transition-all duration-200 cursor-pointer"
                        style={{ touchAction: 'manipulation' }}
                        aria-label={isClickOpen ? "Collapse list" : "Expand list"}
                        type="button"
                    >
                        {isClickOpen ? <CloseIcon /> : <HamburgerIcon />}
                    </button>
                </div>
                {isOpen && (
                    <span className="font-poppins text-sm font-semibold text-white whitespace-nowrap">
                        Articles
                    </span>
                )}
            </div>

            {isOpen && (
                <div
                    ref={scrollContainer}
                    className="pointer-events-auto flex-1 overflow-y-auto p-3 md:p-4 custom-scrollbar min-h-0 relative z-10"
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
                                isMinimized={!isOpen}
                                articleUrl={`/${lang}/${section}/${article.uid}`}
                            />
                        ))}
                        {/* Spacer to prevent articles from being hidden behind legend on mobile */}
                        <div className="h-20 md:h-0" />
                    </div>
                </div>
            )}

            {isOpen && (
                <div className="pointer-events-auto flex-shrink-0 border-t border-white/20 pt-3 md:pt-4 px-3 md:px-4 pb-3 md:pb-4 relative z-0">
                    <div className="flex flex-row gap-2.5 md:gap-4">
                        <div className="flex items-center gap-2.5">
                            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[#FFCC00] border-2 border-white shadow-sm"></div>
                            <span className="font-poppins text-[10px] md:text-xs text-white/50">Story Locations</span>
                        </div>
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
