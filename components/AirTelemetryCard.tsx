"use client";
import { KeyboardEvent, useRef, useState } from "react";
import type { Air } from "@/lib/air";
import { aqiBand } from "@/lib/impact";

export type AirFacts = {
  band: string;
  cigarettes: number;
  window: { from: string; to: string; avgPm25: number } | null;
};

function severityColor(level: number) {
  return `var(--aqi-${Math.min(5, Math.max(0, level))})`;
}

function barColor(pm25: number, inBestWindow: boolean) {
  if (inBestWindow) return "var(--accent)";
  if (pm25 <= 12) return "var(--aqi-0)";
  if (pm25 <= 35.4) return "var(--aqi-1)";
  if (pm25 <= 55.4) return "var(--aqi-2)";
  if (pm25 <= 150.4) return "var(--aqi-3)";
  return "var(--aqi-4)";
}

export default function AirTelemetryCard({ air, facts }: { air: Air; facts: AirFacts }) {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const bandInfo = aqiBand(air.aqi);
  const hours = air.hours?.slice(0, 24) ?? [];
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
              <span aria-live="polite">
                {selectedHour !== null && hours[selectedHour] && (
                  <span className="field-hint tabular">
                    {" "}
                    · {hours[selectedHour].time}: {hours[selectedHour].pm25} µg/m³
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
              const inWin =
                !!facts.window && (h.time === facts.window.from || h.time === facts.window.to);
              const pct = Math.max(8, Math.round((h.pm25 / maxPm25) * 100));
              return (
                <button
                  key={`${h.time}-${i}`}
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  type="button"
                  className="bar-btn"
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
                      background: barColor(h.pm25, inWin),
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
