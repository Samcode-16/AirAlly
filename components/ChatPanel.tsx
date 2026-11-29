"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { capChatHistory, type ChatProfile, type Turn } from "@/lib/chat";

const SUGGESTIONS = [
  "Can my child play outside this evening?",
  "When should I open the windows?",
  "What's the cheapest way to clean our indoor air?",
];

export default function ChatPanel({ profile }: { profile: ChatProfile }) {
  const [turns, setTurns] = useState<(Turn & { provider?: string })[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (turns.length > 0) {
      endRef.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [turns.length, busy]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;

    const history = capChatHistory(turns);
    const snapshot = turns;
    setTurns((t) => [...t, { role: "user", content: message }]);
    setInput("");
    setErr("");
    setBusy(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, history, message }),
        signal: controller.signal,
      });
      const j = (await r.json().catch(() => null)) as { reply?: string; provider?: string; error?: string } | null;
      if (r.ok && j?.reply) {
        const replyText = j.reply;
        setTurns((t) => [...t, { role: "assistant", content: replyText, provider: j.provider }]);
      } else {
        setTurns(snapshot);
        setInput(message);
        setErr(j?.error ?? "Unable to get a reply right now. Please try again.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setTurns(snapshot);
      setInput(message);
      setErr("Network error. Please try again.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <section className="chat-panel" aria-labelledby="chat-title">
      <div className="chat-head">
        <img
          src="/images/airally-mascot.jpg"
          alt=""
          aria-hidden="true"
          width={44}
          height={44}
          decoding="async"
          className="mascot-avatar"
        />
        <div>
          <h2 id="chat-title">Ask AirAlly</h2>
          <p className="chat-hint">Answers use today&apos;s live data for {profile.city} and your household profile.</p>
        </div>
      </div>
      <div
        className="chat-log"
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-busy={busy}
        aria-label="Conversation"
        tabIndex={0}
      >
        {turns.map((t, i) => (
          <p key={`${t.role}-${i}`} className={`chat-msg ${t.role}`}>
            <strong>{t.role === "user" ? "You" : "AirAlly"}:</strong> {t.content}
            {t.provider && <small> · via {t.provider}</small>}
          </p>
        ))}
        {busy && <p className="chat-msg assistant">AirAlly is thinking…</p>}
        <div ref={endRef} />
      </div>
      {err && (
        <p role="alert" className="alert-banner">
          {err}
        </p>
      )}
      {turns.length === 0 && (
        <div className="chat-suggest" role="group" aria-label="Suggested questions">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="chat-chip" disabled={busy} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={onSubmit} className="chat-form">
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        <input
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          placeholder="Ask about today's air, e.g. “Is a morning walk okay?”"
        />
        <button type="submit" className="chat-send-btn" disabled={busy || !input.trim()} aria-busy={busy}>
          Send
        </button>
      </form>
      <small>General guidance only, not medical advice.</small>
    </section>
  );
}
