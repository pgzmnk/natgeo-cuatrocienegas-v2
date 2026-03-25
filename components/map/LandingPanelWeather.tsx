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
    // Get current local time in America/Chihuahua timezone
    const now = new Date();
    const chihuahuaTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chihuahua' }));
    const hours = chihuahuaTime.getHours();
    // Sunrise: 6:00 AM, Sunset: 7:00 PM (19:00)
    return hours >= 6 && hours < 19;
}

function weatherDescription(code: number, lang: SimpleLocale): { label: string; emoji: string } {
    const en = (label: string, emoji: string) => ({ label, emoji });
    const es = (label: string, emoji: string) => ({ label, emoji });

    // Get day/night emoji for clear sky conditions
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', opacity: 0.5 }}>
                <div style={{
                    width: '32px', height: '16px',
                    background: 'rgba(180,168,152,0.4)',
                    borderRadius: '4px',
                    animation: 'glass-shimmer 1.8s ease-in-out infinite',
                }} />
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

    return (
        <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            padding: '12px 14px',
            background: 'rgba(180,168,152,0.28)',
            borderRadius: '10px',
            border: '1px solid rgba(0,0,0,0.1)',
        }}>
            <span style={{ fontSize: '28px', lineHeight: 1, marginTop: '4px', flexShrink: 0 }}>{emoji}</span>
            <div style={{ flex: 1 }}>
                <div style={{
                    fontFamily: 'var(--font-switzer, sans-serif)',
                    fontSize: '18px',
                    fontWeight: 600,
                    color: 'rgba(0,0,0,0.75)',
                    lineHeight: 1.1,
                }}>
                    {weather.temperature}°C
                </div>
                <div style={{
                    fontFamily: 'var(--font-switzer, sans-serif)',
                    fontSize: '11px',
                    color: 'rgba(0,0,0,0.45)',
                    marginTop: '4px',
                }}>
                    {label} · Cuatro Ciénegas
                </div>

                {/* Compact metrics grid: 2x2 */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                    marginTop: '8px',
                }}>
                    {/* Temperature */}
                    <div style={{
                        fontSize: '10px',
                        fontFamily: 'var(--font-switzer, sans-serif)',
                    }}>
                        <div style={{ color: 'rgba(0,0,0,0.45)', fontWeight: 500, marginBottom: '2px' }}>
                            {metricLabels.temperature}
                        </div>
                        <div style={{ color: 'rgba(0,0,0,0.7)', fontWeight: 600 }}>
                            {weather.temperature}°
                        </div>
                    </div>

                    {/* Humidity */}
                    <div style={{
                        fontSize: '10px',
                        fontFamily: 'var(--font-switzer, sans-serif)',
                    }}>
                        <div style={{ color: 'rgba(0,0,0,0.45)', fontWeight: 500, marginBottom: '2px' }}>
                            {metricLabels.humidity}
                        </div>
                        <div style={{ color: 'rgba(0,0,0,0.7)', fontWeight: 600 }}>
                            {weather.humidity}%
                        </div>
                    </div>

                    {/* Precipitation */}
                    <div style={{
                        fontSize: '10px',
                        fontFamily: 'var(--font-switzer, sans-serif)',
                    }}>
                        <div style={{ color: 'rgba(0,0,0,0.45)', fontWeight: 500, marginBottom: '2px' }}>
                            {metricLabels.precipitation}
                        </div>
                        <div style={{ color: 'rgba(0,0,0,0.7)', fontWeight: 600 }}>
                            {weather.precipitation} mm
                        </div>
                    </div>

                    {/* Solar Radiation */}
                    <div style={{
                        fontSize: '10px',
                        fontFamily: 'var(--font-switzer, sans-serif)',
                    }}>
                        <div style={{ color: 'rgba(0,0,0,0.45)', fontWeight: 500, marginBottom: '2px' }}>
                            {metricLabels.radiation}
                        </div>
                        <div style={{ color: 'rgba(0,0,0,0.7)', fontWeight: 600 }}>
                            {weather.radiation} W/m²
                        </div>
                    </div>
                </div>

                {localTime && (
                    <div style={{
                        fontFamily: 'var(--font-switzer, sans-serif)',
                        fontSize: '10px',
                        color: 'rgba(0,0,0,0.4)',
                        marginTop: '8px',
                        fontWeight: 400,
                        letterSpacing: '0.04em',
                    }}>
                        {localTime}
                    </div>
                )}
            </div>
        </div>
    );
};

export default LandingPanelWeather;
