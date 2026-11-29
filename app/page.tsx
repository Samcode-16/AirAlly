"use client";
import { useEffect, useRef, useState } from "react";
import type { Air } from "@/lib/air";
import type { Plan } from "@/lib/llm";
import type { HouseholdProfile } from "@/lib/profile";
import AirTelemetryCard, { type AirFacts } from "@/components/AirTelemetryCard";
import BrandLogo from "@/components/BrandLogo";
import ChatPanel from "@/components/ChatPanel";
import HouseholdForm from "@/components/HouseholdForm";
import PlanView from "@/components/PlanView";

type PlanResult = {
  air: Air;
  facts: AirFacts;
  plan: Plan | null;
  provider: string | null;
};

const HERO_STEPS = [
  {
    num: 1,
    title: "Live PM2.5 & AQI",
    description: "Pulls current particulate readings and a 24-hour hourly forecast for any city.",
    icon: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  },
  {
    num: 2,
    title: "Deterministic maths",
    description: "Computes US AQI band, cigarette analogy, and your cleanest 2-hour window locally.",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </>
    ),
  },
  {
    num: 3,
    title: "Personalised plan",
    description: "Turns those facts into routines, indoor air hacks, and swaps in your chosen language.",
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  },
] as const;

export default function Home() {
  const [res, setRes] = useState<PlanResult | null>(null);
  const [profile, setProfile] = useState<HouseholdProfile | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<"auto" | "light" | "dark">("auto");
  const [reportSeq, setReportSeq] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  function cycleTheme() {
    const next = theme === "auto" ? "dark" : theme === "dark" ? "light" : "auto";
    setTheme(next);
    if (next === "auto") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", next);
    }
  }

  async function submitPlan(nextProfile: HouseholdProfile, notes?: string) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setBusy(true);
    setErr("");
    setRes(null);
    setProfile(null);

    try {
      const r = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nextProfile, notes }),
        signal: controller.signal,
      });
      const j = (await r.json().catch(() => null)) as (PlanResult & { error?: string }) | null;
      if (r.ok && j) {
        setRes(j);
        setProfile(nextProfile);
        setReportSeq((n) => n + 1);
      } else {
        setErr(j?.error ?? "Something went wrong.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setErr("Network error — please check your connection and try again.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <BrandLogo size={42} />
            <div>
              <h1>AirAlly</h1>
              <p className="brand-sub">Smog-smart household action planner</p>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="pill-badge">Live PM2.5 + AI</span>
            <button
              type="button"
              className="icon-btn"
              onClick={cycleTheme}
              aria-label={`Color theme: ${theme}. Click to switch.`}
            >
              {theme === "dark" ? "Dark" : theme === "light" ? "Light" : "Auto"} theme
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="shell" tabIndex={-1}>
        <HouseholdForm busy={busy} onSubmit={submitPlan} />

        <section className="results-stack" aria-label="Air quality and action plan" aria-busy={busy}>
          <p className="sr-only" role="status" aria-live="polite">
            {busy
              ? "Loading air quality data and building your household plan."
              : res
                ? `Air quality report ready for ${res.air.place}. US AQI ${res.air.aqi}, ${res.facts.band}.`
                : ""}
          </p>

          {err && (
            <div role="alert" className="alert-banner">
              <strong>Could not generate plan:</strong> {err}
            </div>
          )}

          {busy && (
            <div className="skeleton-card" role="status" aria-label="Loading plan">
              <span className="sr-only">Loading your air quality data and action plan…</span>
              <div className="shimmer" style={{ width: "42%", height: 26, marginBottom: 14 }} />
              <div className="shimmer" style={{ width: "100%", height: 76, marginBottom: 14 }} />
              <div className="shimmer" style={{ width: "100%", height: 96, marginBottom: 14 }} />
              <div className="shimmer" style={{ width: "78%", height: 20 }} />
            </div>
          )}

          {!busy && !res && !err && (
            <div className="empty-hero">
              <div className="hero-banner">
                <div className="hero-copy">
                  <span className="hero-kicker">
                    <BrandLogo size={18} />
                    Clean-air home guide
                  </span>
                  <h2>Breathe smarter on high-smog days</h2>
                  <p>
                    Pick your city and household details to get live air telemetry, your cleanest 2-hour window to
                    ventilate or commute, and practical zero-to-low-cost actions ranked by real impact.
                  </p>
                </div>
                <div className="hero-art-wrap">
                  <img
                    src="/images/home-corner.jpg"
                    alt="Cartoon illustration of a sunny home corner with fresh air flowing through a window, potted plants, and an air purifier"
                    width={1280}
                    height={720}
                    decoding="async"
                    className="hero-art"
                  />
                </div>
              </div>
              <div className="steps-grid">
                {HERO_STEPS.map((step) => (
                  <div className="step-card" key={step.num}>
                    <div className="step-head">
                      <span className="step-num" aria-hidden="true">
                        {step.num}
                      </span>
                      <svg
                        className="step-icon"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        {step.icon}
                      </svg>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {res && (
            <>
              <AirTelemetryCard key={`air-${reportSeq}`} air={res.air} facts={res.facts} />

              {res.plan ? (
                <PlanView
                  key={`plan-${reportSeq}`}
                  air={res.air}
                  facts={res.facts}
                  plan={res.plan}
                  provider={res.provider}
                />
              ) : (
                <div role="alert" className="alert-banner">
                  <strong>AI plan unavailable right now.</strong> Live air metrics are shown above; add or verify your API
                  keys in <code>.env</code> and try again.
                </div>
              )}

              {profile && <ChatPanel key={`chat-${reportSeq}`} profile={profile} />}
            </>
          )}
        </section>
      </main>
    </>
  );
}
