'use client';

import React, { useEffect, useState } from 'react';

const FACTS = [
    'Cuatro Ciénegas has one of the highest levels of endemism of any freshwater ecosystem on Earth.',
    'The stromatolites here are living fossils — microbial mats nearly identical to those from 3.5 billion years ago.',
    'The desert pools contain bacteria with some of the lowest phosphorus levels ever recorded in aquatic life.',
    'Over 70 species are endemic to Cuatro Ciénegas and found nowhere else on the planet.',
    'The valley is home to 14 distinct species of turtles, lizards, and snakes found only here.',
    'Cuatro Ciénegas springs feed a network of rare desert wetlands in the Chihuahuan Desert.',
    'Scientists study this ecosystem as a model for life on early Earth — or potentially other planets.',
    'The pools' unusual chemistry — low phosphorus, high sulfur — shapes a completely unique food web.',
];

const INTERVAL_MS = 6000;

const LandingPanelFacts: React.FC = () => {
    const [index, setIndex] = useState(0);
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const timer = setInterval(() => {
            setVisible(false);
            setTimeout(() => {
                setIndex(i => (i + 1) % FACTS.length);
                setVisible(true);
            }, 350);
        }, INTERVAL_MS);
        return () => clearInterval(timer);
    }, []);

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
            }}>
                Ecosystem fact
            </div>
            <p style={{
                fontFamily: 'var(--font-averia-serif-libre, serif)',
                fontSize: '13px',
                lineHeight: 1.55,
                color: 'rgba(0,0,0,0.68)',
                margin: 0,
                transition: 'opacity 0.35s ease',
                opacity: visible ? 1 : 0,
            }}>
                {FACTS[index]}
            </p>
        </div>
    );
};

export default LandingPanelFacts;
