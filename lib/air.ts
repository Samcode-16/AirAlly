import { z } from "zod";
import type { Hour } from "./impact";

export type Air = { place: string; pm25: number; pm10: number; aqi: number; hours: Hour[]; demo: boolean };

export const DEMO_AIR: Air = {
  place: "Delhi, India (demo data)",
  pm25: 210,
  pm10: 330,
  aqi: 290,
  demo: true,
  hours: Array.from({ length: 24 }, (_, h) => ({
    time: `${String(h).padStart(2, "0")}:00`,
    pm25: Math.round(210 + 60 * Math.cos(((h - 6) / 24) * 2 * Math.PI)),
  })),
};

const GeoResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string().min(1),
        country: z.string().optional(),
        latitude: z.number().finite(),
        longitude: z.number().finite(),
      }),
    )
    .optional(),
});

const AirQualityResponseSchema = z.object({
  current: z.object({
    time: z.string().optional(),
    pm2_5: z.number().finite(),
    pm10: z.number().finite(),
    us_aqi: z.number().finite(),
  }),
  hourly: z
    .object({
      time: z.array(z.string()).optional(),
      pm2_5: z.array(z.number().finite().nullable()).optional(),
    })
    .optional(),
});

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

async function getJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const init: NextFetchInit = { signal: AbortSignal.timeout(8000), next: { revalidate: 900 } };
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return schema.parse(await res.json());
}

/** Fetches live air quality telemetry and 24h PM2.5 forecast for `city`, falling back to `DEMO_AIR`. */
export async function getAir(city: string): Promise<Air> {
  const query = city.trim();
  if (process.env.DEMO_MODE === "true" || !query) return DEMO_AIR;

  try {
    const geo = await getJson(
      `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(query)}`,
      GeoResponseSchema,
    );
    const g = geo.results?.[0];
    if (!g) throw new Error("City not found");

    const d = await getJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.latitude}&longitude=${g.longitude}` +
        `&current=pm2_5,pm10,us_aqi&hourly=pm2_5&forecast_days=2&timezone=auto`,
      AirQualityResponseSchema,
    );

    const now = d.current.time ?? "";
    const times = d.hourly?.time ?? [];
    const values = d.hourly?.pm2_5 ?? [];

    const hours: Hour[] = times
      .map((t, i) => ({ time: t, pm25: values[i] }))
      .filter(
        (h): h is { time: string; pm25: number } =>
          h.time.length >= 16 && h.time >= now && typeof h.pm25 === "number" && Number.isFinite(h.pm25),
      )
      .slice(0, 24)
      .map((h) => ({ time: h.time.slice(11, 16), pm25: Math.round(h.pm25) }));

    return {
      place: g.country ? `${g.name}, ${g.country}` : g.name,
      pm25: Math.round(d.current.pm2_5),
      pm10: Math.round(d.current.pm10),
      aqi: Math.round(d.current.us_aqi),
      hours,
      demo: false,
    };
  } catch {
    return DEMO_AIR; // never break the user flow
  }
}
