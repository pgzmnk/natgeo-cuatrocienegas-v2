'use client';

import { useEffect } from 'react';

/**
 * Last resort. This replaces the ROOT layout, so it must render its own <html>
 * and <body> — and it cannot rely on anything the root layout provides, which
 * includes the font variables. Everything here is inline and self-contained on
 * purpose; if this file needs an import to render, it cannot do its job.
 */
export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('[global error]', error);
    }, [error]);

    return (
        <html lang="en">
            <body style={{ margin: 0, background: '#000', color: '#FFE8E8' }}>
                <main
                    style={{
                        minHeight: '100svh',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 1.5rem',
                        textAlign: 'center',
                        fontFamily: 'Georgia, "Times New Roman", serif',
                    }}
                >
                    <p
                        style={{
                            margin: '0 0 1rem',
                            fontSize: '0.75rem',
                            letterSpacing: '0.18em',
                            textTransform: 'uppercase',
                            color: 'rgba(255,232,232,0.6)',
                            fontFamily: 'system-ui, sans-serif',
                        }}
                    >
                        Something broke
                    </p>
                    <h1 style={{ margin: '0 0 1.25rem', fontSize: 'clamp(1.75rem, 5vw, 3rem)', lineHeight: 1.15 }}>
                        Cuatro Ciénegas could not load
                    </h1>
                    <p style={{ margin: '0 0 2.25rem', maxWidth: '38ch', lineHeight: 1.6, color: 'rgba(255,232,232,0.78)' }}>
                        An unexpected fault stopped the page from rendering. Reloading usually clears it.
                    </p>
                    <button
                        type="button"
                        onClick={reset}
                        style={{
                            minHeight: 44,
                            padding: '0 1.75rem',
                            borderRadius: 14,
                            border: 'none',
                            background: '#facc15',
                            color: '#000',
                            fontSize: '1rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontFamily: 'system-ui, sans-serif',
                        }}
                    >
                        Reload
                    </button>
                </main>
            </body>
        </html>
    );
}
