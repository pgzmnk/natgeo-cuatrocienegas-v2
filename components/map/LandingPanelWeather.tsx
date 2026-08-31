'use client';

import React, { useEffect, useState } from 'react';
import type { SimpleLocale } from '@/i18n';

function useLocalTime(lang: SimpleLocale) {
    const [time, setTime] = useState('');

    useEffect(() => {
        const localeStr = lang === 'es' ? 'es-MX' : 'en-US';
        const fmt = () =>
            new Date().toLocaleTimeString(localeStr, {
                timeZone: 'America/Chihuahua',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
            }) + ' MST';
        setTime(fmt());
        const timer = setInterval(() => setTime(fmt()), 30_000);
        return () => clearInterval(timer);
    }, [lang]);

    return time;
}

interface WeatherData {
    temperature: number;
    humidity: number;
    precipitation: number;
    radiation: number;
    weatherCode: number;
}

function isDay(): boolean {
    const now = new Date();
    const chihuahuaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chihuahua' }));
    const hours = chihuahuaTime.getHours();
    return hours >= 6 && hours < 19;
}

function weatherDescription(code: number, lang: SimpleLocale): { label: string; emoji: string } {
    const en = (label: string, emoji: string) => ({ label, emoji });
    const es = (label: string, emoji: string) => ({ label, emoji });

    const dayNightEmoji = isDay() ? '☀️' : '🌙';

    if (lang === 'es') {
        if (code === 0) return es('Cielo despejado', dayNightEmoji);
        if (code <= 3) return es('Parcialmente nublado', '⛅');
        if (code <= 48) return es('Neblina', '🌫️');
        if (code <= 55) return es('Llovizna', '🌦️');
        if (code <= 65) return es('Lluvia', '🌧️');
        if (code <= 75) return es('Nieve', '❄️');
        if (code <= 82) return es('Chubascos', '🌧️');
        if (code <= 95) return es('Tormenta eléctrica', '⛈️');
        return es('Tormentoso', '🌩️');
    }
    if (code === 0) return en('Clear sky', dayNightEmoji);
    if (code <= 3) return en('Partly cloudy', '⛅');
    if (code <= 48) return en('Foggy', '🌫️');
    if (code <= 55) return en('Drizzle', '🌦️');
    if (code <= 65) return en('Rain', '🌧️');
    if (code <= 75) return en('Snow', '❄️');
    if (code <= 82) return en('Rain showers', '🌧️');
    if (code <= 95) return en('Thunderstorm', '⛈️');
    return en('Stormy', '🌩️');
}

interface LandingPanelWeatherProps {
    lang: SimpleLocale;
}

const GLASS_CARD: React.CSSProperties = {
    padding: '14px 16px',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.55)',
    background: 'rgba(245, 240, 232, 0.72)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04)',
};

const SHIMMER: React.CSSProperties = {
    background:
        'linear-gradient(90deg, rgba(200,185,160,0) 25%, rgba(200,185,160,0.45) 50%, rgba(200,185,160,0) 75%)',
    backgroundSize: '200% 100%',
    borderRadius: '6px',
    animation: 'glass-shimmer 1.8s ease-in-out infinite',
};

const LandingPanelWeather: React.FC<LandingPanelWeatherProps> = ({ lang }) => {
    const [weather, setWeather] = useState<WeatherData | null>(null);
    const [error, setError] = useState(false);
    const localTime = useLocalTime(lang);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch('/api/weather');
                if (!res.ok) throw new Error('fetch failed');
                const json = await res.json();
                if (cancelled) return;
                setWeather({
                    temperature: json.temperature,
                    humidity: json.humidity,
                    precipitation: json.precipitation,
                    radiation: json.radiation,
                    weatherCode: json.weatherCode,
                });
            } catch {
                if (!cancelled) setError(true);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    if (error) return null;

    if (!weather) {
        return (
            <div
                style={{
                    ...GLASS_CARD,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    opacity: 0.85,
                }}
                aria-hidden
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-start',
                        gap: '12px',
                    }}
                >
                    <div style={{ ...SHIMMER, width: '32px', height: '32px', borderRadius: '10px', flexShrink: 0 }} />
                    <div style={{ ...SHIMMER, width: '64px', height: '26px' }} />
                </div>
                <div style={{ ...SHIMMER, width: '92%', height: '10px' }} />
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '10px 12px',
                    }}
                >
                    {[0, 1, 2, 3].map((i) => (
                        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ ...SHIMMER, width: '70%', height: '9px' }} />
                            <div style={{ ...SHIMMER, width: '50%', height: '12px' }} />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    const { label, emoji } = weatherDescription(weather.weatherCode, lang);

    const metricLabels = {
        temperature: lang === 'es' ? 'Temperatura' : 'Temperature',
        humidity: lang === 'es' ? 'Humedad' : 'Humidity',
        precipitation: lang === 'es' ? 'Precipitación' : 'Precipitation',
        radiation: lang === 'es' ? 'Radiación' : 'Radiation',
    };

    const tempAria =
        lang === 'es'
            ? `${weather.temperature} grados Celsius`
            : `${weather.temperature} degrees Celsius`;

    return (
        <div style={GLASS_CARD}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: '12px',
                    marginBottom: '8px',
                }}
            >
                <span
                    style={{
                        fontSize: '28px',
                        lineHeight: 1,
                        flexShrink: 0,
                    }}
                    aria-hidden
                >
                    {emoji}
                </span>
                <div
                    style={{
                        fontFamily: 'var(--font-switzer, sans-serif)',
                        fontSize: '26px',
                        fontWeight: 700,
                        color: 'rgba(0, 0, 0, 0.82)',
                        lineHeight: 1.15,
                        letterSpacing: '-0.02em',
                    }}
                    aria-label={tempAria}
                >
                    {weather.temperature}
                    <span aria-hidden>°C</span>
                </div>
            </div>

            <div>
                <div
                    style={{
                        fontFamily: 'var(--font-switzer, sans-serif)',
                        fontSize: '12px',
                        color: 'rgba(0, 0, 0, 0.48)',
                        lineHeight: 1.35,
                    }}
                >
                    {label}
                    {localTime ? (
                        <>
                            {' · '}
                            <span
                                style={{
                                    color: 'rgba(0, 0, 0, 0.42)',
                                    letterSpacing: '0.03em',
                                }}
                            >
                                {localTime}
                            </span>
                        </>
                    ) : null}
                </div>

                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '10px 14px',
                        marginTop: '12px',
                    }}
                >
                        <div style={{ fontFamily: 'var(--font-switzer, sans-serif)' }}>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.58)',
                                    fontWeight: 500,
                                    fontSize: '0.75rem',
                                    marginBottom: '3px',
                                    letterSpacing: '0.02em',
                                }}
                            >
                                {metricLabels.temperature}
                            </div>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.78)',
                                    fontWeight: 600,
                                    fontSize: '12px',
                                }}
                            >
                                {weather.temperature}°C
                            </div>
                        </div>
                        <div style={{ fontFamily: 'var(--font-switzer, sans-serif)' }}>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.58)',
                                    fontWeight: 500,
                                    fontSize: '0.75rem',
                                    marginBottom: '3px',
                                    letterSpacing: '0.02em',
                                }}
                            >
                                {metricLabels.humidity}
                            </div>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.78)',
                                    fontWeight: 600,
                                    fontSize: '12px',
                                }}
                            >
                                {weather.humidity}%
                            </div>
                        </div>
                        <div style={{ fontFamily: 'var(--font-switzer, sans-serif)' }}>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.58)',
                                    fontWeight: 500,
                                    fontSize: '0.75rem',
                                    marginBottom: '3px',
                                    letterSpacing: '0.02em',
                                }}
                            >
                                {metricLabels.precipitation}
                            </div>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.78)',
                                    fontWeight: 600,
                                    fontSize: '12px',
                                }}
                            >
                                {weather.precipitation} mm
                            </div>
                        </div>
                        <div style={{ fontFamily: 'var(--font-switzer, sans-serif)' }}>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.58)',
                                    fontWeight: 500,
                                    fontSize: '0.75rem',
                                    marginBottom: '3px',
                                    letterSpacing: '0.02em',
                                }}
                            >
                                {metricLabels.radiation}
                            </div>
                            <div
                                style={{
                                    color: 'rgba(0, 0, 0, 0.78)',
                                    fontWeight: 600,
                                    fontSize: '12px',
                                }}
                            >
                                {weather.radiation} W/m²
                            </div>
                        </div>
                    </div>
            </div>
        </div>
    );
};

export default LandingPanelWeather;
