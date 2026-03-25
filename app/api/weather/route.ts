import { NextResponse } from 'next/server';

interface OpenMeteoResponse {
  current: {
    temperature_2m: number;
    precipitation: number;
  };
  daily: {
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    et0_fao_evapotranspiration: number[];
    sunrise: string[];
    sunset: string[];
  };
  hourly: {
    relative_humidity_2m: number[];
    direct_radiation: number[];
  };
}

interface EnrichedWeatherData {
  temperature: number;
  humidity: number;
  precipitation: number;
  radiation: number;
  weatherCode: number;
}

// Helper to calculate mode (most common value) from array
function getMode(arr: number[]): number {
  if (!arr.length) return 0;
  const frequency: Record<number, number> = {};
  arr.forEach((val) => {
    frequency[val] = (frequency[val] || 0) + 1;
  });
  return Number(
    Object.entries(frequency).reduce((a, b) => (b[1] > a[1] ? b : a))[0]
  );
}

// Helper to calculate average
function getAverage(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

async function fetchWeatherFromOpenMeteo(): Promise<EnrichedWeatherData> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.append('latitude', '26.9854');
  url.searchParams.append('longitude', '-102.0639');
  url.searchParams.append('timezone', 'America/Denver');
  url.searchParams.append(
    'hourly',
    'temperature_2m,relative_humidity_2m,precipitation_probability,cloud_cover,direct_radiation,uv_index,is_day'
  );
  url.searchParams.append(
    'daily',
    'weather_code,temperature_2m_max,sunrise,sunset,precipitation_sum,et0_fao_evapotranspiration'
  );
  url.searchParams.append('current', 'temperature_2m,precipitation');

  const response = await fetch(url.toString(), {
    next: { revalidate: 86400 }, // 24-hour cache
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo API error: ${response.status}`);
  }

  const data: OpenMeteoResponse = await response.json();

  // Calculate 7-day averages
  const dailyData = data.daily;
  const dailyCount = Math.min(7, dailyData.weather_code.length);

  const temperature = Math.round(
    getAverage(dailyData.temperature_2m_max.slice(0, dailyCount))
  );
  const humidity = Math.round(
    getAverage(data.hourly.relative_humidity_2m.slice(0, dailyCount * 24))
  );
  const precipitation = Math.round(
    getAverage(
      dailyData.precipitation_sum.slice(0, dailyCount)
    ) * 10
  ) / 10; // 1 decimal place
  const radiation = Math.round(
    getAverage(data.hourly.direct_radiation.slice(0, dailyCount * 24))
  );
  const weatherCode = getMode(dailyData.weather_code.slice(0, dailyCount));

  return {
    temperature,
    humidity,
    precipitation,
    radiation,
    weatherCode,
  };
}

export async function GET() {
  try {
    const weatherData = await fetchWeatherFromOpenMeteo();
    return NextResponse.json(weatherData, {
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    // Fallback hardcoded values if API fetch fails
    const fallback: EnrichedWeatherData = {
      temperature: 28,
      humidity: 35,
      precipitation: 1,
      radiation: 280,
      weatherCode: 0,
    };
    console.error('Weather API error:', error);
    return NextResponse.json(fallback, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600', // 1-hour cache for fallback
      },
    });
  }
}
