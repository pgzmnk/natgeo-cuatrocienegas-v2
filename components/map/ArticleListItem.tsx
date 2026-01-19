'use client';

import React, { useEffect, useRef } from 'react';
import { asText } from '@prismicio/client';
import TransitionLink from '@/animations/TransitionLink';
import type { ArticlePostDocument } from '@/prismicio-types';

interface ArticleListItemProps {
    article: ArticlePostDocument;
    isSelected: boolean;
    onSelect: (article: ArticlePostDocument) => void;
    scrollContainer: React.RefObject<HTMLDivElement | null>;
    isMinimized: boolean;
    articleUrl: string;
}

const ArticleListItem: React.FC<ArticleListItemProps> = ({
    article,
    isSelected,
    onSelect,
    scrollContainer,
    isMinimized,
    articleUrl
}) => {
    const itemRef = useRef<HTMLDivElement>(null);
    const { data, id } = article;
    const title = asText(data.article_title) || data.name || article.uid || '';
    const enabled = data.enabled ?? false;

    // Scroll selected item into view, ensuring it's fully visible
    useEffect(() => {
        if (isSelected && itemRef.current && scrollContainer.current) {
            setTimeout(() => {
                itemRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                    inline: 'nearest'
                });
            }, 100);
        }
    }, [isSelected, scrollContainer]);

    return (
        <div
            ref={itemRef}
            data-location-id={id}
            className={`p-2 md:p-3 rounded-lg transition-all duration-300 overflow-hidden ${isSelected
                ? 'bg-yellow-500/20 border border-yellow-400/50 shadow-lg shadow-yellow-500/20'
                : 'bg-white/5 border border-white/10 hover:bg-white/10 cursor-pointer'
                }`}
        >
            <button
                onClick={() => onSelect(article)}
                className="w-full text-left cursor-pointer"
            >
                <div className="flex items-center gap-2">
                    <span
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${enabled
                            ? 'bg-green-400 shadow-lg shadow-green-400/50'
                            : 'bg-gray-500'
                            }`}
                    />
                    <h3 className="font-poppins font-semibold text-[var(--color-pink)] text-xs md:text-sm break-words">{title}</h3>
                </div>
            </button>
            {isSelected && !isMinimized && (
                <>
                    <p className="font-poppins text-xs text-gray-300 mt-1.5 md:mt-2 leading-relaxed break-words overflow-hidden">
                        {data.description || 'No description available'}
                    </p>
                    {enabled ? (
                        <TransitionLink
                            href={articleUrl}
                            className="font-poppins inline-block bg-yellow-500/90 hover:bg-yellow-500 text-black font-semibold px-3 py-1 rounded-lg text-xs transition-all duration-200 w-full text-center shadow-lg hover:shadow-yellow-500/30 mt-1.5 md:mt-2"
                        >
                            Read Article →
                        </TransitionLink>
                    ) : (
                        <div className="font-poppins inline-block bg-gray-500/30 text-gray-400 font-semibold px-3 py-1 rounded-lg text-xs w-full text-center cursor-not-allowed mt-1.5 md:mt-2">
                            Coming Soon
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default ArticleListItem;
