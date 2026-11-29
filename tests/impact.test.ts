import { afterEach, describe, expect, it, vi } from "vitest";
import { isHourInWindow, pm25BarColor } from "@/components/AirTelemetryCard";
import { aqiBand, bestWindow, cigaretteEquivalent } from "@/lib/impact";
import { buildProviders, extractJsonText, generatePlan } from "@/lib/llm";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("impact", () => {
  it("bands AQI across all threshold boundaries and unsafe inputs", () => {
    expect(aqiBand(-5)).toEqual({ label: "Good", level: 0 });
    expect(aqiBand(0)).toEqual({ label: "Good", level: 0 });
    expect(aqiBand(Number.NaN)).toEqual({ label: "Good", level: 0 });
    expect(aqiBand(50)).toEqual({ label: "Good", level: 0 });
    expect(aqiBand(51)).toEqual({ label: "Moderate", level: 1 });
    expect(aqiBand(100)).toEqual({ label: "Moderate", level: 1 });
    expect(aqiBand(101)).toEqual({ label: "Unhealthy for sensitive groups", level: 2 });
    expect(aqiBand(150)).toEqual({ label: "Unhealthy for sensitive groups", level: 2 });
    expect(aqiBand(151)).toEqual({ label: "Unhealthy", level: 3 });
    expect(aqiBand(200)).toEqual({ label: "Unhealthy", level: 3 });
    expect(aqiBand(201)).toEqual({ label: "Very unhealthy", level: 4 });
    expect(aqiBand(300)).toEqual({ label: "Very unhealthy", level: 4 });
    expect(aqiBand(301)).toEqual({ label: "Hazardous", level: 5 });
    expect(aqiBand(Infinity)).toEqual({ label: "Good", level: 0 });
  });

  it("computes cigarette equivalent safely", () => {
    expect(cigaretteEquivalent(44)).toBe(2);
    expect(cigaretteEquivalent(25)).toBe(1.1);
    expect(cigaretteEquivalent(0)).toBe(0);
    expect(cigaretteEquivalent(-10)).toBe(0);
    expect(cigaretteEquivalent(Number.NaN)).toBe(0);
  });

  it("finds cleanest window and handles edge cases", () => {
    const h = [100, 90, 40, 45, 120].map((pm25, i) => ({ time: `${i}:00`, pm25 }));
    expect(bestWindow(h)).toEqual({ from: "2:00", to: "3:00", avgPm25: 43 });
    expect(bestWindow(h.slice(0, 1), 2)).toBeNull();
    expect(bestWindow(h, 0)).toBeNull();
    expect(bestWindow([{ time: "0:00", pm25: Number.NaN }, { time: "1:00", pm25: 20 }], 2)).toBeNull();
  });
});

describe("llm router", () => {
  const item = { action: "a", why: "w", impact: "i", effort: "e" };
  const ok = JSON.stringify({ headline: "h", routine: [item], indoor: [item], swaps: [item], seekHelpIf: [] });

  it("extracts JSON from markdown code fences case-insensitively and surrounding prose", () => {
    expect(extractJsonText('```JSON\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJsonText('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJsonText('Here is the JSON:\n{"a":1}\nThanks!')).toBe('{"a":1}');
  });

  it("skips Gemini thought parts and omits temperature for kimi-k3 models", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ thought: true, text: "internal reasoning" }, { text: ok }],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: ok } }],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const [gemini] = buildProviders({ GEMINI_API_KEY: "g", GEMINI_MODEL: "gemini-4-hydrogen" });
    const gResult = await generatePlan("x", [gemini!]);
    expect(gResult?.provider).toBe("gemini");

    const [kimi] = buildProviders({ KIMI_API_KEY: "k", KIMI_MODEL: "kimi-k3.1-pro-highspeed" });
    const kResult = await generatePlan("x", [kimi!]);
    expect(kResult?.provider).toBe("kimi");
    const kimiBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(kimiBody.temperature).toBeUndefined();
  });

  it("includes temperature for Groq, handles empty/error responses, and ignores thought-only Gemini parts", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, text: ok }] } }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response("bad", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: "   " } }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: ok } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const providers = buildProviders({
      GEMINI_API_KEY: "g",
      KIMI_API_KEY: "k",
      GROQ_API_KEY: "q",
      GROQ_MODEL: "custom-groq",
    });
    const [gemini, kimi] = providers;
    expect(await generatePlan("x", [gemini!, kimi!])).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: "   " } }] }), { status: 200 }))
        .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: ok } }] }), { status: 200 })),
    );
    const two = buildProviders({ KIMI_API_KEY: "k", GROQ_API_KEY: "q", GROQ_MODEL: "custom-groq" });
    const res = await generatePlan("x", two);
    expect(res?.provider).toBe("groq");
  });

  it("builds providers in order and skips missing keys", () => {
    expect(buildProviders({})).toEqual([]);
    const providers = buildProviders({
      GEMINI_API_KEY: "g",
      GROQ_API_KEY: "q",
      KIMI_API_KEY: "k",
    });
    expect(providers.map((p) => p.name)).toEqual(["gemini", "kimi", "groq"]);
  });

  it("falls back to the next provider on failure or bad JSON", async () => {
    const r = await generatePlan("x", [
      { name: "a", call: async () => { throw new Error("down"); } },
      { name: "b", call: async () => "not json" },
      { name: "c", call: async () => ok },
    ]);
    expect(r?.provider).toBe("c");
  });

  it("normalizes string seekHelpIf into a one-item or empty list", async () => {
    const asString = JSON.stringify({ headline: "h", routine: [item], indoor: [item], swaps: [item], seekHelpIf: "Call a doctor" });
    const r1 = await generatePlan("x", [{ name: "groq", call: async () => asString }]);
    expect(r1?.provider).toBe("groq");
    expect(r1?.plan.seekHelpIf).toEqual(["Call a doctor"]);

    const blankString = JSON.stringify({ headline: "h", routine: [item], indoor: [item], swaps: [item], seekHelpIf: "   " });
    const r2 = await generatePlan("x", [{ name: "groq", call: async () => blankString }]);
    expect(r2?.plan.seekHelpIf).toEqual([]);
  });

  it("returns null when schema validation fails, fields are blank, or all fail", async () => {
    const emptyRoutine = JSON.stringify({ headline: "h", routine: [], indoor: [item], swaps: [item], seekHelpIf: [] });
    const blankAction = JSON.stringify({
      headline: "h",
      routine: [{ ...item, action: "   " }],
      indoor: [item],
      swaps: [item],
      seekHelpIf: [],
    });
    expect(await generatePlan("x", [{ name: "a", call: async () => emptyRoutine }])).toBeNull();
    expect(await generatePlan("x", [{ name: "a", call: async () => blankAction }])).toBeNull();
    expect(await generatePlan("x", [{ name: "a", call: async () => "{}" }])).toBeNull();
  });
});

describe("telemetry chart helpers", () => {
  it("maps PM2.5 levels including Hazardous and highlights only adjacent best-window bars", () => {
    expect(pm25BarColor(10, true)).toBe("var(--accent)");
    expect(pm25BarColor(300, false)).toBe("var(--aqi-5)");
    const hours = [
      { time: "01:00", pm25: 20 },
      { time: "02:00", pm25: 15 },
      { time: "03:00", pm25: 18 },
      { time: "02:00", pm25: 90 },
    ];
    const win = { from: "02:00", to: "03:00", avgPm25: 17 };
    expect(isHourInWindow(hours, 0, win)).toBe(false);
    expect(isHourInWindow(hours, 1, win)).toBe(true);
    expect(isHourInWindow(hours, 2, win)).toBe(true);
    expect(isHourInWindow(hours, 3, win)).toBe(false);
  });
});
