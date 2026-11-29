import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ActionSection from "@/components/ActionSection";
import AirTelemetryCard from "@/components/AirTelemetryCard";
import BrandLogo from "@/components/BrandLogo";
import ChatPanel from "@/components/ChatPanel";
import HouseholdForm from "@/components/HouseholdForm";
import PlanView from "@/components/PlanView";
import RootLayout from "@/app/layout";
import Home from "@/app/page";
import { DEMO_AIR } from "@/lib/air";
import { buildFacts } from "@/lib/prompt";

describe("accessibility & semantic markup", () => {
  it("RootLayout provides html lang, favicon metadata, and skip-to-main-content link", () => {
    const html = renderToStaticMarkup(
      React.createElement(RootLayout, null, React.createElement("div", null, "App")),
    );
    expect(html).toContain('lang="en"');
    expect(html).toContain('href="#main-content"');
    expect(html).toContain("Skip to main content");
  });

  it("Home renders header, brand logo, main#main-content landmark, hero cartoon, and accessible theme switch", () => {
    const html = renderToStaticMarkup(React.createElement(Home));
    expect(html).toContain("<header");
    expect(html).toContain('class="brand-logo-svg"');
    expect(html).toContain('<main id="main-content" class="shell" tabindex="-1">');
    expect(html).toContain("<h1>AirAlly</h1>");
    expect(html).toContain('src="/images/home-corner.jpg"');
    expect(html).toContain('alt="Cartoon illustration of a sunny home corner');
    expect(html).toContain('aria-label="Color theme: auto. Click to switch."');
    expect(html).toContain('role="status"');
  });

  it("BrandLogo generates unique SVG gradient IDs across multiple instances", () => {
    const html = renderToStaticMarkup(
      React.createElement("div", null, React.createElement(BrandLogo), React.createElement(BrandLogo, { size: 18 })),
    );
    const ids = [...html.matchAll(/id="(airally-bg-[^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("HouseholdForm wires labels, fieldsets, presets, radio indicators, busy state, and hints", () => {
    const idleHtml = renderToStaticMarkup(React.createElement(HouseholdForm, { busy: false, onSubmit: () => {} }));
    expect(idleHtml).toContain('for="city"');
    expect(idleHtml).toContain('id="city"');
    expect(idleHtml).toContain('aria-pressed="true"');
    expect(idleHtml).toContain("<fieldset>");
    expect(idleHtml).toContain("<legend>");
    expect(idleHtml).toContain('class="choice-radio"');
    expect(idleHtml).toContain('aria-describedby="notes-hint"');
    expect(idleHtml).toContain('id="notes-hint"');

    const busyHtml = renderToStaticMarkup(React.createElement(HouseholdForm, { busy: true, onSubmit: () => {} }));
    expect(busyHtml).toContain("disabled");
    expect(busyHtml).toContain('aria-busy="true"');
    expect(busyHtml).toContain('class="spinner" aria-hidden="true"');
  });

  it("AirTelemetryCard exposes accessible SVG gauge, roving-tabindex bars, and empty-forecast fallback", () => {
    const facts = buildFacts(DEMO_AIR);
    const html = renderToStaticMarkup(React.createElement(AirTelemetryCard, { air: DEMO_AIR, facts }));
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="US AQI ${DEMO_AIR.aqi} out of 400 scale, ${facts.band}"`);
    expect(html).toContain("<title>");
    expect(html).toContain('role="group" aria-label="Hourly PM2.5 forecast bars"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-live="polite" aria-atomic="true"');

    const noForecastAir = { ...DEMO_AIR, hours: [] };
    const noForecastHtml = renderToStaticMarkup(
      React.createElement(AirTelemetryCard, { air: noForecastAir, facts: buildFacts(noForecastAir) }),
    );
    expect(noForecastHtml).toContain("Forecast unavailable");
    expect(noForecastHtml).not.toContain('aria-label="Hourly PM2.5 forecast bars"');
  });

  it("PlanView and ActionSection implement progressbar, WAI-ARIA tablist/tabpanel, and toggle labels", () => {
    const facts = buildFacts(DEMO_AIR);
    const plan = {
      headline: "Protect indoor air today",
      routine: [{ action: "Walk at noon", why: "Cleanest window", impact: "Lower exposure", effort: "Free" }],
      indoor: [{ action: "Seal window gaps", why: "Keep smoke out", impact: "Lower indoor PM", effort: "Low" }],
      swaps: [{ action: "Cook with induction", why: "Zero indoor soot", impact: "Cleaner kitchen", effort: "Medium" }],
      seekHelpIf: ["Wheezing or chest tightness"],
    };
    const html = renderToStaticMarkup(
      React.createElement(PlanView, { air: DEMO_AIR, facts, plan, provider: "gemini" }),
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain('aria-valuemax="3"');
    expect(html).toContain('aria-valuetext="0 of 3 actions done (0%)"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="plan-tabpanel"');
    expect(html).toContain('id="plan-tabpanel" role="tabpanel" aria-labelledby="tab-all"');
    expect(html).toContain('aria-label="Mark &quot;Walk at noon&quot; as done"');
    expect(html).toContain('aria-label="Medical warning signs"');

    const noWarnHtml = renderToStaticMarkup(
      React.createElement(PlanView, { air: DEMO_AIR, facts, plan: { ...plan, seekHelpIf: [] }, provider: null }),
    );
    expect(noWarnHtml).not.toContain('aria-label="Medical warning signs"');

    const doneSectionHtml = renderToStaticMarkup(
      React.createElement(ActionSection, {
        id: "routine",
        title: "Daily routine",
        items: plan.routine,
        done: { "routine:0:Walk at noon": true },
        onToggle: () => {},
      }),
    );
    expect(doneSectionHtml).toContain('data-done="true"');
    expect(doneSectionHtml).toContain('aria-pressed="true"');
    expect(doneSectionHtml).toContain('aria-label="Mark &quot;Walk at noon&quot; as not done"');
  });

  it("ChatPanel provides live log region, keyboard scrollability, decorative mascot, and labelled input", () => {
    const html = renderToStaticMarkup(
      React.createElement(ChatPanel, {
        profile: {
          city: "Delhi",
          members: ["child"],
          commute: "car",
          cooking: "lpg",
          budget: "low",
          language: "English",
        },
      }),
    );
    expect(html).toContain('aria-labelledby="chat-title"');
    expect(html).toContain('src="/images/airally-mascot.jpg"');
    expect(html).toContain('alt="" aria-hidden="true"');
    expect(html).toContain('role="log" aria-live="polite" aria-relevant="additions text" aria-busy="false"');
    expect(html).toContain('aria-label="Conversation" tabindex="0"');
    expect(html).toContain('for="chat-input"');
    expect(html).toContain('class="chat-send-btn"');
  });

  it("globals.css enforces focus-visible, skip-link, reduced-motion, forced-colors, and avoids outline: none", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain(":focus-visible");
    expect(css).toContain(".skip-link");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (forced-colors: active)");
    expect(css).not.toContain("outline: none");
    expect(css.match(/\.sr-only\s*\{/g)?.length).toBe(1);
    expect(css.match(/@media print\s*\{/g)?.length).toBe(1);
  });
});
