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

const SHARE_BUTTON_STYLE: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '7px 12px',
    borderRadius: '8px',
    border: '1px solid rgba(0,0,0,0.12)',
    cursor: 'pointer',
    transition: 'background 0.15s',
    fontFamily: 'var(--font-switzer, sans-serif)',
    fontSize: '12px',
    fontWeight: 500,
    pointerEvents: 'auto',
    touchAction: 'manipulation',
};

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

    const background = showCopied
        ? 'rgba(60,180,90,0.15)'
        : overlay
            ? 'rgba(255,255,255,0.9)'
            : 'rgba(180,168,152,0.28)';
    const color = showCopied ? 'rgba(30,120,60,0.9)' : overlay ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.6)';
    const border = overlay ? '1px solid rgba(255,255,255,0.5)' : '1px solid rgba(0,0,0,0.12)';

    return (
        <>
            <button
                onClick={handleShare}
                aria-label="Share"
                style={{
                    ...SHARE_BUTTON_STYLE,
                    background,
                    color,
                    border,
                }}
            >
                <ShareIcon />
                {showCopied ? 'Link copied!' : 'Share'}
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
