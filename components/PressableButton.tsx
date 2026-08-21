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
            // Activation lives on onClick only. A native <button> fires click for
            // mouse, for touch (synthesised), and for keyboard Enter/Space — so this
            // is the single path that works for every input method. Firing from
            // onMouseUp/onTouchEnd instead, as this previously did, silently excluded
            // keyboard users entirely.
            onClick={() => {
                if (!disabled) onPress();
            }}
            // Pointer handlers below are presentation only: they drive the pressed
            // visual and must not trigger onPress, or mouse/touch would double-fire.
            onMouseDown={() => {
                if (disabled) return;
                setIsPressed(true);
            }}
            onMouseUp={() => setIsPressed(false)}
            onMouseLeave={() => setIsPressed(false)}
            onTouchStart={() => {
                if (disabled) return;
                setIsPressed(true);
            }}
            onTouchEnd={() => setIsPressed(false)}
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

