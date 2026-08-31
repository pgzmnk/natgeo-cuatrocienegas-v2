'use client';

import React, { useState } from 'react';
import SharePopup from '@/components/SharePopup';

const ShareIcon = () => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="2.5" r="1.5" />
        <circle cx="13" cy="13.5" r="1.5" />
        <circle cx="3" cy="8" r="1.5" />
        <line x1="4.4" y1="7.2" x2="11.6" y2="3.3" />
        <line x1="4.4" y1="8.8" x2="11.6" y2="12.7" />
    </svg>
);

export interface ShareButtonProps {
    /** Custom URL to share. When omitted, uses window.location.href (clipboard fallback). */
    url?: string;
    /** Title for navigator.share and SharePopup. */
    title?: string;
    /** Image URL for SharePopup. */
    image?: string;
    /** When true, button uses lighter style for overlay on dark images. */
    overlay?: boolean;
}

export const ShareButton: React.FC<ShareButtonProps> = ({ url, title, image, overlay }) => {
    const [showCopied, setShowCopied] = useState(false);
    const [showPopup, setShowPopup] = useState(false);

    const shareUrl = url ?? (typeof window !== 'undefined' ? window.location.href : '');
    const shareTitle = title ?? 'Cuatro Ciénegas';

    const handleShare = async () => {
        const targetUrl = url ?? (typeof window !== 'undefined' ? window.location.href : '');
        const targetTitle = title ?? 'Cuatro Ciénegas';

        if (typeof navigator !== 'undefined' && navigator.share) {
            try {
                await navigator.share({ url: targetUrl, title: targetTitle, text: targetTitle });
            } catch {
                if (url !== undefined) {
                    setShowPopup(true);
                } else {
                    await navigator.clipboard.writeText(targetUrl);
                    setShowCopied(true);
                    setTimeout(() => setShowCopied(false), 2000);
                }
            }
        } else if (url !== undefined) {
            setShowPopup(true);
        } else {
            await navigator.clipboard.writeText(targetUrl);
            setShowCopied(true);
            setTimeout(() => setShowCopied(false), 2000);
        }
    };

    const baseClass =
        'inline-flex items-center gap-2 rounded-xl px-3 py-2 min-h-[44px] font-switzer text-xs font-medium tracking-wide transition-colors pointer-events-auto touch-manipulation cursor-pointer';
    const className = showCopied
        ? `${baseClass} bg-emerald-500/15 text-emerald-100 border border-emerald-400/25`
        : overlay
            ? `${baseClass} bg-white/90 text-black/70 border border-white/60 hover:bg-white`
            : `${baseClass} bg-[rgba(208,200,180,0.28)] text-black/65 border border-black/10 hover:bg-[rgba(208,200,180,0.38)]`;

    return (
        <>
            <button
                onClick={handleShare}
                aria-label="Share"
                className={className}
            >
                <ShareIcon />
                {showCopied ? 'Copied' : 'Share'}
            </button>
            {showPopup && url && (
                <SharePopup
                    url={shareUrl}
                    title={shareTitle}
                    image={image}
                    onClose={() => setShowPopup(false)}
                />
            )}
        </>
    );
};

export default ShareButton;
