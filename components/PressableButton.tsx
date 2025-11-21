'use client';

import React, { useState } from 'react';

type Props = {
    onPress: () => void;
    children: React.ReactNode;
    className?: string;
    ariaLabel?: string;
    title?: string;
};

export function PressableButton({ onPress, children, className, ariaLabel, title }: Props) {
    const [isPressed, setIsPressed] = useState(false);

    return (
        <button
            className={`${className ?? ''} transition-all duration-150 cursor-pointer ${isPressed ? 'bg-white/60 shadow-inner scale-95' : ''
                }`}
            style={{ touchAction: 'manipulation' }}
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => {
                setIsPressed(false);
                onPress();
            }}
            onMouseLeave={() => setIsPressed(false)}
            onTouchStart={() => setIsPressed(true)}

            onTouchEnd={() => {
                setIsPressed(false);
                onPress();
            }}
            onTouchCancel={() => setIsPressed(false)}
            type="button"
            aria-label={ariaLabel}
            title={title}
        >
            {children}
        </button>
    );
}

