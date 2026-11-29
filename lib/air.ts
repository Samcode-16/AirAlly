import { Hour } from "./impact";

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

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

async function getJson(url: string) {
  const init: NextFetchInit = { signal: AbortSignal.timeout(8000), next: { revalidate: 900 } };
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getAir(city: string): Promise<Air> {
  const query = city.trim();
  if (process.env.DEMO_MODE === "true" || !query) return DEMO_AIR;

  try {
    const geo = await getJson(
      `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(query)}`,
    );
    const g = geo?.results?.[0];
    if (!g) throw new Error("City not found");

    const d = await getJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.latitude}&longitude=${g.longitude}` +
        `&current=pm2_5,pm10,us_aqi&hourly=pm2_5&forecast_days=2&timezone=auto`,
    );

    const now = typeof d?.current?.time === "string" ? d.current.time : "";
    const times: string[] = Array.isArray(d?.hourly?.time) ? d.hourly.time : [];
    const values: (number | null)[] = Array.isArray(d?.hourly?.pm2_5) ? d.hourly.pm2_5 : [];

    const hours: Hour[] = times
      .map((t, i) => ({ time: t, pm25: values[i] }))
      .filter((h): h is { time: string; pm25: number } => h.time >= now && typeof h.pm25 === "number")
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
