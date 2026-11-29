"use client";
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Air } from "@/lib/air";
import type { Plan } from "@/lib/llm";
import ActionSection from "./ActionSection";
import type { AirFacts } from "./AirTelemetryCard";

type TabKey = "all" | "routine" | "indoor" | "swaps";

type PlanViewProps = {
  air: Air;
  facts: AirFacts;
  plan: Plan;
  provider: string | null;
};

export default function PlanView({ air, facts, plan, provider }: PlanViewProps) {
  const [tab, setTab] = useState<TabKey>("all");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    all: null,
    routine: null,
    indoor: null,
    swaps: null,
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const totalActions = plan.routine.length + plan.indoor.length + plan.swaps.length;
  const completedCount = useMemo(() => Object.values(done).filter(Boolean).length, [done]);
  const progressPct = totalActions ? Math.round((completedCount / totalActions) * 100) : 0;

  const tabs: [TabKey, string][] = [
    ["all", `All (${totalActions})`],
    ["routine", `Daily routine (${plan.routine.length})`],
    ["indoor", `Indoor hacks (${plan.indoor.length})`],
    ["swaps", `Sustainable swaps (${plan.swaps.length})`],
  ];

  function toggleDone(key: string) {
    setDone((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    e.preventDefault();
    const nextKey = tabs[nextIndex][0];
    setTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  async function copyPlan() {
    const fmt = (title: string, items: Plan["routine"]) =>
      `${title}\n` +
      items.map((i) => `- ${i.action}\n  Why: ${i.why}\n  Impact: ${i.impact} (${i.effort})`).join("\n");
    const text = [
      `AirAlly Plan — ${air.place} (AQI ${air.aqi}: ${facts.band}, PM2.5 ${air.pm25} µg/m³)`,
      plan.headline,
      fmt("Daily routine", plan.routine),
      fmt("Indoor air hacks", plan.indoor),
      fmt("Sustainable swaps", plan.swaps),
      plan.seekHelpIf.length ? `Seek medical help if: ${plan.seekHelpIf.join("; ")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }

    setCopyStatus(ok ? "copied" : "failed");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyStatus("idle"), 2500);
  }

  return (
    <>
      <div className="plan-header">
        <h2 className="plan-headline">{plan.headline}</h2>
        <div className="plan-meta-row">
          <div className="progress-wrap">
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Daily actions completed"
              aria-valuenow={completedCount}
              aria-valuemin={0}
              aria-valuemax={totalActions}
            >
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="tabular">
              {completedCount} of {totalActions} done today
            </span>
          </div>
          <div className="topbar-actions no-print">
            <button type="button" className="icon-btn" onClick={copyPlan}>
              {copyStatus === "copied" ? "Copied!" : copyStatus === "failed" ? "Copy failed" : "Copy plan"}
            </button>
            <button type="button" className="icon-btn" onClick={() => window.print()}>
              Print / PDF
            </button>
            <span className="sr-only" role="status" aria-live="polite">
              {copyStatus === "copied"
                ? "Action plan copied to clipboard."
                : copyStatus === "failed"
                  ? "Could not access clipboard. Use Print or select text manually."
                  : ""}
            </span>
          </div>
        </div>

        <div className="tabs-row no-print" role="tablist" aria-label="Plan sections">
          {tabs.map(([key, label], index) => (
            <button
              key={key}
              id={`tab-${key}`}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls="plan-tabpanel"
              tabIndex={tab === key ? 0 : -1}
              className="tab-btn"
              onClick={() => setTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div id="plan-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0} className="tabpanel-stack">
        {(tab === "all" || tab === "routine") && (
          <ActionSection id="routine" title="Daily routine" items={plan.routine} done={done} onToggle={toggleDone} />
        )}
        {(tab === "all" || tab === "indoor") && (
          <ActionSection id="indoor" title="Indoor air hacks" items={plan.indoor} done={done} onToggle={toggleDone} />
        )}
        {(tab === "all" || tab === "swaps") && (
          <ActionSection id="swaps" title="Sustainable swaps" items={plan.swaps} done={done} onToggle={toggleDone} />
        )}
      </div>

      {plan.seekHelpIf.length > 0 && (
        <div className="alert-banner" role="region" aria-label="Medical warning signs">
          <strong>Seek medical help if:</strong> {plan.seekHelpIf.join("; ")}.
        </div>
      )}

      <footer className="footer-note">
        <span>Generated via {provider ?? "AI"} · Live data via Open-Meteo</span>
        <span>General guidance only, not medical advice.</span>
      </footer>
    </>
  );
}
