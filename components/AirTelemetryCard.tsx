"use client";
import { KeyboardEvent, useRef, useState } from "react";
import type { Air } from "@/lib/air";
import { aqiBand, type Hour } from "@/lib/impact";
import type { AirFacts } from "@/lib/prompt";

export type { AirFacts };

const PM25_COLORS = [
  [12, "var(--aqi-0)"],
  [35.4, "var(--aqi-1)"],
  [55.4, "var(--aqi-2)"],
  [150.4, "var(--aqi-3)"],
  [250.4, "var(--aqi-4)"],
  [Infinity, "var(--aqi-5)"],
] as const;

function severityColor(level: number) {
  return `var(--aqi-${Math.min(5, Math.max(0, level))})`;
}

export function pm25BarColor(pm25: number, inBestWindow: boolean): string {
  if (inBestWindow) return "var(--accent)";
  const match = PM25_COLORS.find(([max]) => pm25 <= max);
  return match ? match[1] : "var(--aqi-5)";
}

export function isHourInWindow(hours: readonly Hour[], index: number, window: AirFacts["window"]): boolean {
  if (!window) return false;
  const current = hours[index];
  if (!current) return false;
  if (window.from === window.to) return current.time === window.from;
  return (
    (current.time === window.from && hours[index + 1]?.time === window.to) ||
    (current.time === window.to && hours[index - 1]?.time === window.from)
  );
}

export default function AirTelemetryCard({ air, facts }: { air: Air; facts: AirFacts }) {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const bandInfo = aqiBand(air.aqi);
  const hours = air.hours?.slice(0, 24) ?? [];
  const activeBarIndex = selectedHour ?? 0;
  const activeHour = selectedHour !== null ? hours[selectedHour] : undefined;
  const maxPm25 = hours.length ? Math.max(...hours.map((h) => h.pm25), 25) : 100;
  const gaugePct = Math.min(100, Math.round((air.aqi / 400) * 100));
  const gaugeCirc = 2 * Math.PI * 28;

  function handleBarKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (!hours.length) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % hours.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + hours.length) % hours.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = hours.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    setSelectedHour(nextIdx);
    barRefs.current[nextIdx]?.focus();
  }

  return (
    <section className="aqi-card" aria-labelledby="air-place-heading">
      <div className="aqi-top">
        <div>
          <h2 id="air-place-heading" className="place-title">
            {air.place}
            {air.demo && <span className="demo-tag">Demo sample</span>}
          </h2>
          <span className={`aqi-band-pill aqi-level-${bandInfo.level}`}>
            US AQI {air.aqi} · {facts.band}
          </span>
        </div>

        <div className="gauge-box">
          <svg
            className="gauge-svg"
            viewBox="0 0 72 72"
            role="img"
            aria-label={`US AQI ${air.aqi} out of 400 scale, ${facts.band}`}
          >
            <title>{`US AQI ${air.aqi} (${facts.band})`}</title>
            <circle cx="36" cy="36" r="28" fill="none" stroke="var(--surface-2)" strokeWidth="7" />
            <circle
              cx="36"
              cy="36"
              r="28"
              fill="none"
              stroke={severityColor(bandInfo.level)}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={gaugeCirc}
              strokeDashoffset={gaugeCirc * (1 - gaugePct / 100)}
              transform="rotate(-90 36 36)"
            />
            <text
              x="36"
              y="39"
              textAnchor="middle"
              fill="currentColor"
              fontSize="15"
              fontWeight="800"
              className="tabular"
              aria-hidden="true"
            >
              {air.aqi}
            </text>
          </svg>
        </div>
      </div>

      <div className="metrics-grid">
        <div className="metric-tile">
          <span className="metric-k">PM2.5</span>
          <span className="metric-v">{air.pm25} µg/m³</span>
          <span className="metric-sub">Fine particulates</span>
        </div>
        <div className="metric-tile">
          <span className="metric-k">PM10</span>
          <span className="metric-v">{air.pm10} µg/m³</span>
          <span className="metric-sub">Coarse dust</span>
        </div>
        <div className="metric-tile">
          <span className="metric-k">24h Analogy</span>
          <span className="metric-v">≈ {facts.cigarettes} cigs</span>
          <span className="metric-sub">Berkeley Earth rule</span>
        </div>
        <div className="metric-tile highlight">
          <span className="metric-k">Cleanest 2h window</span>
          <span className="metric-v">{facts.window ? `${facts.window.from}–${facts.window.to}` : "—"}</span>
          <span className="metric-sub">
            {facts.window ? `≈ ${facts.window.avgPm25} µg/m³ avg` : "Forecast unavailable"}
          </span>
        </div>
      </div>

      {hours.length > 0 && (
        <div className="chart-box">
          <div className="chart-head">
            <strong>
              Next 24h PM2.5 forecast
              <span aria-live="polite" aria-atomic="true">
                {activeHour && (
                  <span className="field-hint tabular">
                    {" "}
                    · {activeHour.time}: {activeHour.pm25} µg/m³
                  </span>
                )}
              </span>
            </strong>
            <span className="chart-legend">
              <span>
                <span className="dot" aria-hidden="true" style={{ background: "var(--accent)" }} />
                Cleanest window
              </span>
              <span>
                <span className="dot" aria-hidden="true" style={{ background: "var(--aqi-3)" }} />
                Peak smog
              </span>
            </span>
          </div>
          <div className="chart-bars" role="group" aria-label="Hourly PM2.5 forecast bars">
            {hours.map((h, i) => {
              const inWin = isHourInWindow(hours, i, facts.window);
              const pct = Math.max(8, Math.round((h.pm25 / maxPm25) * 100));
              return (
                <button
                  key={`${h.time}-${i}`}
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  type="button"
                  className="bar-btn"
                  tabIndex={activeBarIndex === i ? 0 : -1}
                  data-selected={selectedHour === i}
                  aria-pressed={selectedHour === i}
                  aria-label={`${h.time}: ${h.pm25} µg/m³${inWin ? " (cleanest window)" : ""}`}
                  title={`${h.time} — ${h.pm25} µg/m³`}
                  onMouseEnter={() => setSelectedHour(i)}
                  onFocus={() => setSelectedHour(i)}
                  onClick={() => setSelectedHour(i)}
                  onKeyDown={(e) => handleBarKeyDown(e, i)}
                >
                  <span
                    className="bar-fill"
                    style={{
                      height: `${pct}%`,
                      background: pm25BarColor(h.pm25, inWin),
                    }}
                  />
                </button>
              );
            })}
          </div>
          <div className="chart-axis" aria-hidden="true">
            <span>{hours[0]?.time}</span>
            <span>{hours[Math.floor(hours.length / 2)]?.time}</span>
            <span>{hours[hours.length - 1]?.time}</span>
          </div>
        </div>
      )}
    </section>
  );
}
