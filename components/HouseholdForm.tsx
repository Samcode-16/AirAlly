"use client";
import { FormEvent, useState } from "react";
import {
  BUDGET_OPTIONS,
  COMMUTE_OPTIONS,
  COOKING_OPTIONS,
  LANGUAGE_OPTIONS,
  MEMBER_OPTIONS,
  PlanRequestSchema,
  QUICK_CITIES,
  type HouseholdProfile,
} from "@/lib/profile";

const RADIO_GROUPS = [
  { name: "commute", label: "Main commute", options: COMMUTE_OPTIONS },
  { name: "cooking", label: "Cooking fuel", options: COOKING_OPTIONS },
  { name: "budget", label: "Budget for air fixes", options: BUDGET_OPTIONS },
  { name: "language", label: "Plan language", options: LANGUAGE_OPTIONS },
] as const;

type HouseholdFormProps = {
  busy: boolean;
  onSubmit: (profile: HouseholdProfile, notes?: string) => Promise<void> | void;
};

export default function HouseholdForm({ busy, onSubmit }: HouseholdFormProps) {
  const [city, setCity] = useState("Delhi");
  const [notesLen, setNotesLen] = useState(0);
  const [validationErr, setValidationErr] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const rawNotes = String(f.get("notes") ?? "").trim();
    const parsed = PlanRequestSchema.safeParse({
      city: String(f.get("city") ?? ""),
      members: f.getAll("members").map(String),
      commute: String(f.get("commute") ?? ""),
      cooking: String(f.get("cooking") ?? ""),
      budget: String(f.get("budget") ?? ""),
      language: String(f.get("language") ?? ""),
      notes: rawNotes || undefined,
    });

    if (!parsed.success) {
      setValidationErr("Please enter a city name with at least 2 characters.");
      return;
    }

    setValidationErr("");
    const { notes, ...profile } = parsed.data;
    void onSubmit(profile, notes);
  }

  return (
    <section className="panel sticky-panel" aria-labelledby="household-form-heading">
      <div className="panel-head panel-head-row">
        <img
          src="/images/airally-mascot.jpg"
          alt=""
          aria-hidden="true"
          width={48}
          height={48}
          decoding="async"
          className="mascot-avatar"
        />
        <div>
          <h2 id="household-form-heading">Your household today</h2>
          <p>Tailored around who is at home, your commute, cooking fuel, and budget.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="city">
            City
            <span className="field-hint">Live Open-Meteo lookup</span>
          </label>
          <div className="input-wrap">
            <span className="input-icon" aria-hidden="true">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <input
              id="city"
              name="city"
              type="text"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                if (validationErr) setValidationErr("");
              }}
              autoComplete="address-level2"
              required
              minLength={2}
              maxLength={60}
              aria-invalid={validationErr ? "true" : undefined}
              aria-describedby={validationErr ? "city-error" : undefined}
              placeholder="Enter a city name…"
            />
          </div>
          {validationErr && (
            <p id="city-error" role="alert" className="field-error">
              {validationErr}
            </p>
          )}
          <div className="chip-row" role="group" aria-label="Quick city presets">
            {QUICK_CITIES.map((preset) => {
              const isSelected = city.trim().toLowerCase() === preset.toLowerCase();
              return (
                <button
                  key={preset}
                  type="button"
                  className="city-chip"
                  data-active={isSelected}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setCity(preset);
                    if (validationErr) setValidationErr("");
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        <fieldset>
          <legend>
            Who is at home?
            <span className="field-hint">Select all that apply</span>
          </legend>
          <div className="choice-grid">
            {MEMBER_OPTIONS.map(([val, label]) => (
              <label key={val} className="choice-pill">
                <input type="checkbox" name="members" value={val} className="sr-only" />
                <span className="choice-check" aria-hidden="true">
                  ✓
                </span>
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {RADIO_GROUPS.map((group) => (
          <fieldset key={group.name}>
            <legend>{group.label}</legend>
            <div className="choice-pills">
              {group.options.map(([val, label], i) => (
                <label key={val} className="choice-pill">
                  <input
                    type="radio"
                    name={group.name}
                    value={val}
                    defaultChecked={i === 0}
                    className="sr-only"
                  />
                  <span className="choice-radio" aria-hidden="true" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="field">
          <label className="field-label" htmlFor="notes">
            Anything else? (optional)
            <span id="notes-hint" className="field-hint tabular">
              {notesLen}/200
            </span>
          </label>
          <textarea
            id="notes"
            name="notes"
            maxLength={200}
            rows={2}
            aria-describedby="notes-hint"
            placeholder="e.g. ground-floor flat, morning school run at 7:30…"
            onChange={(e) => setNotesLen(e.target.value.length)}
          />
        </div>

        <button type="submit" className="primary-btn" disabled={busy} aria-busy={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Building your smog-smart plan…
            </>
          ) : (
            "Get my smog-smart plan"
          )}
        </button>
      </form>
    </section>
  );
}
