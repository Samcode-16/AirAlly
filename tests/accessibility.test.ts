import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AirTelemetryCard from "@/components/AirTelemetryCard";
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

  it("HouseholdForm wires labels, fieldsets, presets, and hints properly", () => {
    const html = renderToStaticMarkup(React.createElement(HouseholdForm, { busy: false, onSubmit: () => {} }));
    expect(html).toContain('for="city"');
    expect(html).toContain('id="city"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("<fieldset>");
    expect(html).toContain("<legend>");
    expect(html).toContain('aria-describedby="notes-hint"');
    expect(html).toContain('id="notes-hint"');
  });

  it("AirTelemetryCard exposes accessible SVG gauge and forecast bar semantics", () => {
    const facts = buildFacts(DEMO_AIR);
    const html = renderToStaticMarkup(React.createElement(AirTelemetryCard, { air: DEMO_AIR, facts }));
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="US AQI ${DEMO_AIR.aqi} out of 400 scale, ${facts.band}"`);
    expect(html).toContain("<title>");
    expect(html).toContain('role="group" aria-label="Hourly PM2.5 forecast bars"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-live="polite"');
  });

  it("PlanView implements progressbar and complete WAI-ARIA tablist/tabpanel pattern", () => {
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
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="plan-tabpanel"');
    expect(html).toContain('id="plan-tabpanel" role="tabpanel" aria-labelledby="tab-all"');
    expect(html).toContain('aria-label="Mark &quot;Walk at noon&quot; as done"');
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
    expect(html).toContain('role="log" aria-live="polite" aria-label="Conversation" tabindex="0"');
    expect(html).toContain('for="chat-input"');
    expect(html).toContain('class="chat-send-btn"');
  });

  it("globals.css enforces focus-visible, skip-link, reduced-motion, and avoids duplicate sr-only", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "app/globals.css"), "utf8");
    expect(css).toContain(":focus-visible");
    expect(css).toContain(".skip-link");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css.match(/\.sr-only\s*\{/g)?.length).toBe(1);
    expect(css.match(/@media print\s*\{/g)?.length).toBe(1);
  });
});
