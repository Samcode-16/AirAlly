"use client";
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Air } from "@/lib/air";
import type { Plan } from "@/lib/llm";
import ActionSection from "./ActionSection";
import type { AirFacts } from "./AirTelemetryCard";

type SectionKey = "routine" | "indoor" | "swaps";
type TabKey = "all" | SectionKey;

const SECTIONS: readonly { key: SectionKey; tabLabel: string; sectionTitle: string }[] = [
  { key: "routine", tabLabel: "Daily routine", sectionTitle: "Daily routine" },
  { key: "indoor", tabLabel: "Indoor hacks", sectionTitle: "Indoor air hacks" },
  { key: "swaps", tabLabel: "Sustainable swaps", sectionTitle: "Sustainable swaps" },
];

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

  const totalActions = SECTIONS.reduce((sum, s) => sum + plan[s.key].length, 0);
  const completedCount = useMemo(() => Object.values(done).filter(Boolean).length, [done]);
  const progressPct = totalActions ? Math.round((completedCount / totalActions) * 100) : 0;

  const tabs: [TabKey, string][] = [
    ["all", `All (${totalActions})`],
    ...SECTIONS.map((s): [TabKey, string] => [s.key, `${s.tabLabel} (${plan[s.key].length})`]),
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

    const target = tabs[nextIndex];
    if (!target) return;
    e.preventDefault();
    const [nextKey] = target;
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
      ...SECTIONS.map((s) => fmt(s.sectionTitle, plan[s.key])),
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
              aria-valuetext={`${completedCount} of ${totalActions} actions done (${progressPct}%)`}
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
        {SECTIONS.filter((s) => tab === "all" || tab === s.key).map((s) => (
          <ActionSection key={s.key} id={s.key} title={s.sectionTitle} items={plan[s.key]} done={done} onToggle={toggleDone} />
        ))}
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
