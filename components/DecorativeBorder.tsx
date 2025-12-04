'use client';

import React from 'react';

interface DecorativeBorderProps {
    verticalHeight?: number;
    horizontalWidth?: number;
    lineThickness?: number;
    offsetY?: number;
    color?: string | null;
    flipped?: boolean;
}

const DecorativeBorder: React.FC<DecorativeBorderProps> = ({
    verticalHeight = 120,
    horizontalWidth = '80vw',
    lineThickness = 2,
    offsetY = 0,
    color = '#ef4444',
    flipped = false
}) => {
    return (
        <div
            className="absolute left-1/2 -translate-x-1/2 z-50 pointer-events-none"
            style={{
                top: `${offsetY}px`,
                transform: `translateX(-50%) ${flipped ? 'rotate(180deg)' : 'rotate(0deg)'}`
            }}
        >
            {/* Horizontal line */}
            <div
                className="absolute left-1/2 -translate-x-1/2"
                style={{
                    width: `${horizontalWidth}`,
                    height: `${lineThickness}px`,
                    top: `${verticalHeight}px`,
                    backgroundColor: color || '#ef4444'
                }}
            />
            {/* Vertical line */}
            <div
                className="absolute left-1/2 -translate-x-1/2"
                style={{
                    width: `${lineThickness}px`,
                    height: `${verticalHeight}px`,
                    top: '0px',
                    backgroundColor: color || '#ef4444'
                }}
            />
        </div>
    );
};

export default DecorativeBorder;

