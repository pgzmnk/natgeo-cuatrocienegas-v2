'use client';

import React, { Suspense, lazy, useEffect, useState } from 'react';

function useLocalTime() {
    const [time, setTime] = useState('');

    useEffect(() => {
        const fmt = () =>
            new Date().toLocaleTimeString('en-US', {
                timeZone: 'America/Chihuahua',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
            }) + ' MST';
        setTime(fmt());
        const timer = setInterval(() => setTime(fmt()), 30_000);
        return () => clearInterval(timer);
    }, []);

    return time;
}

const SUMMARY =
    'Cuatro Ciénegas is a desert valley in northern Mexico home to one of Earth\'s most extraordinary ecosystems. ' +
    'Its spring-fed pools harbor over 70 endemic species and living stromatolites — microbial mats nearly identical ' +
    'to life forms from 3.5 billion years ago. The water chemistry here is unlike anywhere else: extremely low ' +
    'phosphorus and high sulfur, producing a unique food web that scientists study as a model for early Earth ' +
    'and even potential life on other planets.';

function SummaryContent() {
    return (
        <p style={{
            fontFamily: 'var(--font-averia-serif-libre, serif)',
            fontSize: '13px',
            lineHeight: 1.55,
            color: 'rgba(0,0,0,0.68)',
            margin: 0,
        }}>
            {SUMMARY}
        </p>
    );
}

const DelayedSummary = lazy(
    () => new Promise<{ default: React.ComponentType }>(resolve => {
        setTimeout(() => resolve({ default: SummaryContent }), 10_000);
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

const LandingPanelFacts: React.FC = () => {
    const localTime = useLocalTime();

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
                {localTime && <span style={{ fontWeight: 400, letterSpacing: '0.04em' }}>{localTime}</span>}
            </div>
            <Suspense fallback={<GeneratingPlaceholder />}>
                <DelayedSummary />
            </Suspense>
        </div>
    );
};

export default LandingPanelFacts;
