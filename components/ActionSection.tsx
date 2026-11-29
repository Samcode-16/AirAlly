"use client";
import type { Plan } from "@/lib/llm";

type ActionSectionProps = {
  id: string;
  title: string;
  items: Plan["routine"];
  done: Record<string, boolean>;
  onToggle: (key: string) => void;
};

function SectionIcon({ id }: { id: string }) {
  if (id === "routine") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  if (id === "indoor") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
  );
}

export default function ActionSection({ id, title, items, done, onToggle }: ActionSectionProps) {
  return (
    <section className="section-block" aria-labelledby={id}>
      <h3 className="section-title" id={id}>
        <span className="section-icon" aria-hidden="true">
          <SectionIcon id={id} />
        </span>
        {title}
        <span className="field-hint">({items.length})</span>
      </h3>
      {items.map((item, idx) => {
        const key = `${id}:${idx}:${item.action}`;
        const isDone = !!done[key];
        return (
          <article className="action-card" data-done={isDone} key={key}>
            <button
              type="button"
              className="tick-btn no-print"
              aria-pressed={isDone}
              aria-label={`Mark "${item.action}" as ${isDone ? "not done" : "done"}`}
              onClick={() => onToggle(key)}
            >
              <span className="tick-box" aria-hidden="true">
                {isDone ? "✓" : ""}
              </span>
            </button>
            <div>
              <h4 className="action-title">{item.action}</h4>
              <div className="action-details">
                <div className="detail-row">
                  <strong>Why:</strong>
                  <span>{item.why}</span>
                </div>
                <div className="impact-callout">
                  <strong>Direct impact:</strong> {item.impact}
                </div>
              </div>
              <span className="effort-tag">Effort / cost: {item.effort}</span>
            </div>
          </article>
        );
      })}
    </section>
  );
}
