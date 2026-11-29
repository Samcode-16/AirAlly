// Deterministic impact maths: the LLM never invents these numbers.
const BANDS = [
  [50, "Good"],
  [100, "Moderate"],
  [150, "Unhealthy for sensitive groups"],
  [200, "Unhealthy"],
  [300, "Very unhealthy"],
  [Infinity, "Hazardous"],
] as const;

export function aqiBand(aqi: number) {
  const safeAqi = Number.isFinite(aqi) ? Math.max(0, aqi) : 0;
  const match = BANDS.findIndex(([max]) => safeAqi <= max);
  const level = match === -1 ? BANDS.length - 1 : match;
  const entry = BANDS[level] ?? BANDS[0];
  return { label: entry[1], level };
}

/** Rough analogy (Berkeley Earth): ~22 µg/m³ PM2.5 over 24h ≈ 1 cigarette/day. */
export const cigaretteEquivalent = (pm25: number) => {
  if (!Number.isFinite(pm25) || pm25 <= 0) return 0;
  return Math.round((pm25 / 22) * 10) / 10;
};

export type Hour = { time: string; pm25: number };

/** Finds the `len`-hour stretch with the lowest average PM2.5. */
export function bestWindow(hours: Hour[], len = 2) {
  if (len <= 0 || hours.length < len) return null;
  let best = { start: 0, avg: Infinity };
  for (let i = 0; i <= hours.length - len; i++) {
    const slice = hours.slice(i, i + len);
    if (slice.some((h) => !Number.isFinite(h.pm25))) continue;
    const avg = slice.reduce((s, h) => s + h.pm25, 0) / len;
    if (avg < best.avg) best = { start: i, avg };
  }
  const fromHour = hours[best.start];
  const toHour = hours[best.start + len - 1];
  if (!Number.isFinite(best.avg) || !fromHour || !toHour) return null;
  return {
    from: fromHour.time,
    to: toHour.time,
    avgPm25: Math.round(best.avg),
  };
}
