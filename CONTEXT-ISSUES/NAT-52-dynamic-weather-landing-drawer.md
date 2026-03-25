# CONTEXT-NAT-52 — Dynamic weather on the landing drawer weather section

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-52 only. Do not touch anything outside this scope.

---

## Goal

Replace the current direct Open-Meteo API call in `LandingPanelWeather.tsx` with a **pass-through API route** that caches the response daily and returns enriched 7-day average weather data for Cuatro Ciénegas.

---

## 1. Create API route: `app/api/weather/route.ts`

### Fetch from Open-Meteo

```
https://api.open-meteo.com/v1/forecast?latitude=26.9854&longitude=-102.0639&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,cloud_cover,direct_radiation,uv_index,is_day&timezone=America%2FDenver&daily=weather_code,temperature_2m_max,sunrise,sunset,precipitation_sum,et0_fao_evapotranspiration&current=temperature_2m,precipitation
```

### Compute and return 7-day averages for:

| Metric | Field |
|---|---|
| Temperature (°C) | `temperature` |
| Relative humidity (%) | `humidity` |
| Precipitation (mm) | `precipitation` |
| Solar/direct radiation (W/m²) | `radiation` |
| Most common weather code | `weatherCode` (mode of daily weather codes) |

### Caching

Use Next.js `fetch` with `next: { revalidate: 86400 }` (24-hour cache). Alternatively, store a timestamp in module scope and re-fetch if stale.

### Fallback (hardcoded values)

If the API fetch fails, return:

```json
{ "temperature": 28, "humidity": 35, "precipitation": 1, "radiation": 280, "weatherCode": 0 }
```

---

## 2. Update `LandingPanelWeather.tsx`

- Fetch from `/api/weather` instead of directly from Open-Meteo
- Display all 5 metrics: temperature (°C), humidity (%), precipitation (mm), solar radiation (W/m²)
- Keep existing card styling — expand metrics display to show all 4 values in a compact grid

### Day/night detection

Hardcode these times in the **America/Chihuahua** timezone:
- Sunrise: 6:00 AM
- Sunset: 7:00 PM (19:00)

If current local time is between 6am–7pm → **day icon**; otherwise → **night icon**.

### Icons

Keep the existing emoji icon set (`☀️`, `⛅`, `🌧️`, etc.); add `🌙` for night sky condition.

### Temperature

Display in **Celsius only** — no conversion toggle.

---

## What NOT to touch

- `Map3DClient.tsx`
- `animations/SmoothScrolling.tsx`
- Any slice components
- Prismic schemas

---

## Verification

- [ ] `/api/weather` returns valid JSON with `temperature`, `humidity`, `precipitation`, `radiation`, `weatherCode`
- [ ] Weather data displays in the landing drawer with all 4 metric values
- [ ] Day icon shown between 6am–7pm (America/Chihuahua); night icon otherwise
- [ ] If Open-Meteo is unreachable, fallback values are used (no crash)
- [ ] API response is cached for 24 hours (verify via browser network tab — response headers show cache)
- [ ] `npm run build` passes with no TypeScript errors
