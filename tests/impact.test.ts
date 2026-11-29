import { describe, expect, it } from "vitest";
import { aqiBand, bestWindow, cigaretteEquivalent } from "@/lib/impact";
import { buildProviders, extractJsonText, generatePlan } from "@/lib/llm";

describe("impact", () => {
  it("bands AQI across all threshold boundaries and unsafe inputs", () => {
    expect(aqiBand(-5)).toEqual({ label: "Good", level: 0 });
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

  it("extracts JSON from markdown code fences case-insensitively", () => {
    expect(extractJsonText('```JSON\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJsonText('```\n{"a":1}\n```')).toBe('{"a":1}');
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

  it("returns null when schema validation fails or all fail", async () => {
    const emptyRoutine = JSON.stringify({ headline: "h", routine: [], indoor: [item], swaps: [item], seekHelpIf: [] });
    expect(await generatePlan("x", [{ name: "a", call: async () => emptyRoutine }])).toBeNull();
    expect(await generatePlan("x", [{ name: "a", call: async () => "{}" }])).toBeNull();
  });
});
