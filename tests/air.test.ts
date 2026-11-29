import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_AIR, getAir } from "@/lib/air";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.DEMO_MODE;
});

describe("getAir", () => {
  it("returns demo data when DEMO_MODE is true or city is blank", async () => {
    process.env.DEMO_MODE = "true";
    expect(await getAir("London")).toEqual(DEMO_AIR);

    delete process.env.DEMO_MODE;
    expect(await getAir("   ")).toEqual(DEMO_AIR);
  });

  it("fetches and normalizes Open-Meteo geocoding and air-quality data", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ name: "Bengaluru", country: "India", latitude: 12.97, longitude: 77.59 }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            current: { time: "2026-11-29T10:00", pm2_5: 42.6, pm10: 78.2, us_aqi: 118.4 },
            hourly: {
              time: ["2026-11-29T09:00", "2026-11-29T10:00", "2026-11-29T11:00", "2026-11-29T12:00"],
              pm2_5: [55, 43.2, null, 31.7],
            },
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);
    const air = await getAir(" Bengaluru ");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("name=Bengaluru");
    expect(air).toEqual({
      place: "Bengaluru, India",
      pm25: 43,
      pm10: 78,
      aqi: 118,
      demo: false,
      hours: [
        { time: "10:00", pm25: 43 },
        { time: "12:00", pm25: 32 },
      ],
    });
  });

  it("formats place without trailing comma when country is omitted", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ results: [{ name: "Singapore", latitude: 1.35, longitude: 103.8 }] }), {
            status: 200,
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              current: { time: "2026-11-29T10:00", pm2_5: 14, pm10: 22, us_aqi: 55 },
              hourly: { time: ["2026-11-29T10:00"], pm2_5: [14] },
            }),
            { status: 200 },
          ),
        ),
    );

    const air = await getAir("Singapore");
    expect(air.place).toBe("Singapore");
  });

  it("falls back to demo data when city is missing or upstream fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ results: [] }), { status: 200 })),
    );
    expect(await getAir("Atlantis")).toEqual(DEMO_AIR);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response("err", { status: 502 })));
    expect(await getAir("Delhi")).toEqual(DEMO_AIR);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("timeout")));
    expect(await getAir("Delhi")).toEqual(DEMO_AIR);
  });

  it("falls back to demo data when Open-Meteo returns null current metrics", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ results: [{ name: "Delhi", latitude: 28.6, longitude: 77.2 }] }), {
            status: 200,
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              current: { time: "2026-11-29T10:00", pm2_5: null, pm10: 100, us_aqi: 150 },
            }),
            { status: 200 },
          ),
        ),
    );
    expect(await getAir("Delhi")).toEqual(DEMO_AIR);
  });

  it("filters past/malformed timestamps and caps hourly forecast at 24 entries", async () => {
    const hourlyTimes = [
      "2026-11-29T09:00",
      "bad",
      ...Array.from({ length: 30 }, (_, i) => `2026-11-29T${String(10 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 === 0 ? "00" : "30"}`),
    ];
    const hourlyValues = hourlyTimes.map((_, i) => i + 10);

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ results: [{ name: "Mumbai", country: "India", latitude: 19.07, longitude: 72.87 }] }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              current: { time: "2026-11-29T10:00", pm2_5: 50, pm10: 90, us_aqi: 137 },
              hourly: { time: hourlyTimes, pm2_5: hourlyValues },
            }),
            { status: 200 },
          ),
        ),
    );

    const air = await getAir("Mumbai");
    expect(air.hours).toHaveLength(24);
    expect(air.hours[0]).toEqual({ time: "10:00", pm25: 12 });
  });
});
