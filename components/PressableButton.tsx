'use client';

import React, { useState } from 'react';

type Props = {
    onPress: () => void;
    children: React.ReactNode;
    className?: string;
    ariaLabel?: string;
    title?: string;
    /** When true, press feedback is suppressed and onPress is not called */
    disabled?: boolean;
};

/** Shared visual press — works on outline, glass, and solid fills */
const PRESSED_CLASSES =
    'scale-95 shadow-inner brightness-[0.92] ring-2 ring-inset ring-white/35';

export function PressableButton({ onPress, children, className, ariaLabel, title, disabled }: Props) {
    const [isPressed, setIsPressed] = useState(false);

    const showPressed = isPressed && !disabled;

    return (
        <button
            className={`${className ?? ''} transition-all duration-150 ease-out cursor-pointer ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${showPressed ? PRESSED_CLASSES : ''
                }`}
            style={{ touchAction: 'manipulation' }}
            onMouseDown={() => {
                if (disabled) return;
                setIsPressed(true);
            }}
            onMouseUp={() => {
                setIsPressed(false);
                if (!disabled) onPress();
            }}
            onMouseLeave={() => setIsPressed(false)}
            onTouchStart={() => {
                if (disabled) return;
                setIsPressed(true);
            }}

            onTouchEnd={() => {
                setIsPressed(false);
                if (!disabled) onPress();
            }}
            onTouchCancel={() => setIsPressed(false)}
            type="button"
            aria-label={ariaLabel}
            title={title}
            disabled={disabled}
        >
            {children}
        </button>
    );
}

