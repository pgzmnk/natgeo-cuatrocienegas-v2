'use client';

import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { SimpleLocale } from '@/i18n';

const SUMMARY_EN =
    'Cuatro Ciénegas is a desert valley in northern Mexico home to one of Earth\'s most extraordinary ecosystems. ' +
    'Its spring-fed pools harbor over 70 endemic species and living stromatolites — microbial mats nearly identical ' +
    'to life forms from 3.5 billion years ago. The water chemistry here is unlike anywhere else: extremely low ' +
    'phosphorus and high sulfur, producing a unique food web that scientists study as a model for early Earth ' +
    'and even potential life on other planets.';

const SUMMARY_ES =
    'Cuatro Ciénegas es un valle desértico en el norte de México que alberga uno de los ecosistemas más extraordinarios ' +
    'de la Tierra. Sus pozas alimentadas por manantiales cobijan más de 70 especies endémicas y estromatolitos vivos — ' +
    'tapetes microbianos casi idénticos a formas de vida de hace 3,500 millones de años. La química del agua aquí es ' +
    'única: extremadamente baja en fósforo y rica en azufre, creando una red alimentaria que los científicos estudian ' +
    'como modelo de la Tierra primitiva e incluso de posible vida en otros planetas.';

const TRUNCATE_LEN = 120;
type SummaryProps = { expanded: boolean; onExpand: () => void; summary: string; moreLabel: string };

function SummaryContent({ expanded, onExpand, summary, moreLabel }: SummaryProps) {
    const truncated = !expanded && summary.length > TRUNCATE_LEN;
    const text = truncated ? summary.slice(0, TRUNCATE_LEN).trim() + '...' : summary;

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
                        // 29x18 was the smallest target in the product and the only
                        // one short on both axes, at the lower-left of a bottom sheet —
                        // the far side of a right-handed thumb arc. The negative margin
                        // plus padding grows the hit box to 45x44 while the glyph stays
                        // visually 6px below the paragraph and left-aligned with it.
                        marginTop: '-7px',
                        padding: '13px 16px 13px 0',
                        touchAction: 'manipulation',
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
                    {moreLabel}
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

interface GeneratingPlaceholderProps {
    label: string;
}

function GeneratingPlaceholder({ label }: GeneratingPlaceholderProps) {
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
            {label}{dots}
        </p>
    );
}

interface LandingPanelFactsProps {
    lang: SimpleLocale;
}

const LandingPanelFacts: React.FC<LandingPanelFactsProps> = ({ lang }) => {
    const [expanded, setExpanded] = useState(false);
    const summary = lang === 'es' ? SUMMARY_ES : SUMMARY_EN;
    const aiLabel = lang === 'es' ? 'Resumen IA ✨' : 'AI summary ✨';
    const generatingLabel = lang === 'es' ? 'Generando resumen' : 'Generating summary';
    const moreLabel = lang === 'es' ? 'más' : 'more';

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
                fontSize: '0.75rem',
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                // 0.4 on the #e7e0d6 facts card was 2.75:1. 0.58 gives 4.92:1.
                color: 'rgba(0,0,0,0.58)',
            }}>
                <span>{aiLabel}</span>
            </div>
            <Suspense fallback={<GeneratingPlaceholder label={generatingLabel} />}>
                <DelayedSummary expanded={expanded} onExpand={() => setExpanded(true)} summary={summary} moreLabel={moreLabel} />
            </Suspense>
        </div>
    );
};

export default LandingPanelFacts;
