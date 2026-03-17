'use client';

import React, { useEffect, useState } from 'react';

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

interface WeatherData {
    temperature: number;
    weatherCode: number;
}

function weatherDescription(code: number): { label: string; emoji: string } {
    if (code === 0) return { label: 'Clear sky', emoji: '☀️' };
    if (code <= 3) return { label: 'Partly cloudy', emoji: '⛅' };
    if (code <= 48) return { label: 'Foggy', emoji: '🌫️' };
    if (code <= 55) return { label: 'Drizzle', emoji: '🌦️' };
    if (code <= 65) return { label: 'Rain', emoji: '🌧️' };
    if (code <= 75) return { label: 'Snow', emoji: '❄️' };
    if (code <= 82) return { label: 'Rain showers', emoji: '🌧️' };
    if (code <= 95) return { label: 'Thunderstorm', emoji: '⛈️' };
    return { label: 'Stormy', emoji: '🌩️' };
}

const LandingPanelWeather: React.FC = () => {
    const [weather, setWeather] = useState<WeatherData | null>(null);
    const [error, setError] = useState(false);
    const localTime = useLocalTime();

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(
                    'https://api.open-meteo.com/v1/forecast?latitude=26.9916&longitude=-102.0758&current=temperature_2m,weather_code'
                );
                if (!res.ok) throw new Error('fetch failed');
                const json = await res.json();
                if (cancelled) return;
                setWeather({
                    temperature: Math.round(json.current.temperature_2m),
                    weatherCode: json.current.weather_code,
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

    const { label, emoji } = weatherDescription(weather.weatherCode);

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 14px',
            background: 'rgba(180,168,152,0.28)',
            borderRadius: '10px',
            border: '1px solid rgba(0,0,0,0.1)',
        }}>
            <span style={{ fontSize: '22px', lineHeight: 1 }}>{emoji}</span>
            <div>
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
                    marginTop: '2px',
                }}>
                    {label} · Cuatro Ciénegas
                </div>
                {localTime && (
                    <div style={{
                        fontFamily: 'var(--font-switzer, sans-serif)',
                        fontSize: '10px',
                        color: 'rgba(0,0,0,0.4)',
                        marginTop: '2px',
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
