'use client';

import React, { Suspense, lazy, useEffect, useState } from 'react';

const SUMMARY =
    'Cuatro Ciénegas is a desert valley in northern Mexico home to one of Earth\'s most extraordinary ecosystems. ' +
    'Its spring-fed pools harbor over 70 endemic species and living stromatolites — microbial mats nearly identical ' +
    'to life forms from 3.5 billion years ago. The water chemistry here is unlike anywhere else: extremely low ' +
    'phosphorus and high sulfur, producing a unique food web that scientists study as a model for early Earth ' +
    'and even potential life on other planets.';

const TRUNCATE_LEN = 120;
type SummaryProps = { expanded: boolean; onExpand: () => void };

function SummaryContent({ expanded, onExpand }: SummaryProps) {
    const truncated = !expanded && SUMMARY.length > TRUNCATE_LEN;
    const text = truncated ? SUMMARY.slice(0, TRUNCATE_LEN).trim() + '...' : SUMMARY;

    return (
        <div>
            <p style={{
                fontFamily: 'var(--font-averia-serif-libre, serif)',
                fontSize: '13px',
                lineHeight: 1.55,
                color: 'rgba(0,0,0,0.68)',
                margin: 0,
            }}>
                {text}
            </p>
            {truncated && (
                <button
                    type="button"
                    onClick={onExpand}
                    style={{
                        marginTop: '6px',
                        padding: 0,
                        border: 'none',
                        background: 'none',
                        fontFamily: 'var(--font-switzer, sans-serif)',
                        fontSize: '12px',
                        fontWeight: 500,
                        color: 'rgba(0,0,0,0.55)',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                    }}
                >
                    more
                </button>
            )}
        </div>
    );
}

const DelayedSummary = lazy(
    () => new Promise<{ default: React.ComponentType<SummaryProps> }>(resolve => {
        setTimeout(() => resolve({ default: SummaryContent }), 5_000);
    })
);

function GeneratingPlaceholder() {
    const [dots, setDots] = useState('');

    useEffect(() => {
        const timer = setInterval(() => {
            setDots(d => d.length >= 3 ? '' : d + '.');
        }, 400);
        return () => clearInterval(timer);
    }, []);

    return (
        <p style={{
            fontFamily: 'var(--font-averia-serif-libre, serif)',
            fontSize: '13px',
            lineHeight: 1.55,
            color: 'rgba(0,0,0,0.45)',
            margin: 0,
            fontStyle: 'italic',
        }}>
            Generating summary{dots}
        </p>
    );
}

interface LandingPanelFactsProps {
    shareButton?: React.ReactNode;
}

const LandingPanelFacts: React.FC<LandingPanelFactsProps> = ({ shareButton }) => {
    const [expanded, setExpanded] = useState(false);

    return (
        <div style={{
            padding: '12px 14px',
            background: 'rgba(180,168,152,0.22)',
            borderRadius: '10px',
            border: '1px solid rgba(0,0,0,0.08)',
            minHeight: '64px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
        }}>
            <div style={{
                fontFamily: 'var(--font-switzer, sans-serif)',
                fontSize: '10px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(0,0,0,0.4)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
            }}>
                <span>AI summary ✨</span>
                {shareButton}
            </div>
            <Suspense fallback={<GeneratingPlaceholder />}>
                <DelayedSummary expanded={expanded} onExpand={() => setExpanded(true)} />
            </Suspense>
        </div>
    );
};

export default LandingPanelFacts;
