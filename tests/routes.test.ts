import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { DEMO_AIR } from "@/lib/air";
import { parseApiRequest } from "@/lib/api";

const mockGetAir = vi.fn();
const mockGeneratePlan = vi.fn();
const mockGenerateReply = vi.fn();

vi.mock("@/lib/air", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/air")>();
  return { ...actual, getAir: (...args: unknown[]) => mockGetAir(...args) };
});

vi.mock("@/lib/llm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/llm")>();
  return { ...actual, generatePlan: (...args: unknown[]) => mockGeneratePlan(...args) };
});

vi.mock("@/lib/chat", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/chat")>();
  return { ...actual, generateReply: (...args: unknown[]) => mockGenerateReply(...args) };
});

const validProfile = {
  city: "Delhi",
  members: ["child"],
  commute: "public-transit",
  cooking: "lpg",
  budget: "low",
  language: "English",
};

const samplePlan = {
  headline: "Keep indoor air clean today",
  routine: [{ action: "Shift walk", why: "Lower PM2.5", impact: "Less exposure", effort: "Free" }],
  indoor: [{ action: "Close windows", why: "Block smog", impact: "Reduces infiltration", effort: "Free" }],
  swaps: [{ action: "Use metro", why: "Fewer emissions", impact: "Lower tailpipe PM", effort: "Low" }],
  seekHelpIf: ["Shortness of breath"],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAir.mockResolvedValue(DEMO_AIR);
});

describe("POST /api/plan", () => {
  it("rejects malformed or invalid bodies with 400", async () => {
    const { POST } = await import("@/app/api/plan/route");
    const req = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "x-forwarded-for": "10.1.0.1" },
      body: JSON.stringify({ ...validProfile, city: "A" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns air, facts, and generated plan on valid request", async () => {
    mockGeneratePlan.mockResolvedValueOnce({ plan: samplePlan, provider: "gemini" });
    const { POST } = await import("@/app/api/plan/route");
    const req = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "x-forwarded-for": "10.1.0.2" },
      body: JSON.stringify({ ...validProfile, notes: "morning walk" }),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.air.place).toBe(DEMO_AIR.place);
    expect(body.facts.band).toBe("Very unhealthy");
    expect(body.plan).toEqual(samplePlan);
    expect(body.provider).toBe("gemini");
  });

  it("still returns telemetry with null plan when AI fails", async () => {
    mockGeneratePlan.mockResolvedValueOnce(null);
    const { POST } = await import("@/app/api/plan/route");
    const req = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: { "x-forwarded-for": "10.1.0.3" },
      body: JSON.stringify(validProfile),
    });
    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.plan).toBeNull();
    expect(body.provider).toBeNull();
  });

  it("rate limits after 8 requests per IP", async () => {
    mockGeneratePlan.mockResolvedValue({ plan: samplePlan, provider: "gemini" });
    const { POST } = await import("@/app/api/plan/route");
    for (let i = 0; i < 8; i++) {
      const r = await POST(
        new Request("http://localhost/api/plan", {
          method: "POST",
          headers: { "x-forwarded-for": "10.1.0.4" },
          body: JSON.stringify(validProfile),
        }),
      );
      expect(r.status).toBe(200);
    }
    const blocked = await POST(
      new Request("http://localhost/api/plan", {
        method: "POST",
        headers: { "x-forwarded-for": "10.1.0.4" },
        body: JSON.stringify(validProfile),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects malformed JSON bodies and oversized chat history with 400", async () => {
    const { POST: planPost } = await import("@/app/api/plan/route");
    const badJsonRes = await planPost(
      new Request("http://localhost/api/plan", {
        method: "POST",
        headers: { "x-forwarded-for": "10.3.0.1" },
        body: "{bad-json",
      }),
    );
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get("cache-control")).toBe("no-store");

    const { POST: chatPost } = await import("@/app/api/chat/route");
    const longHistory = Array.from({ length: 13 }, (_, i) => ({ role: "user", content: `m${i}` }));
    const tooLongRes = await chatPost(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.3.0.2" },
        body: JSON.stringify({ profile: validProfile, history: longHistory, message: "Hi" }),
      }),
    );
    expect(tooLongRes.status).toBe(400);
  });
});

describe("parseApiRequest", () => {
  it("returns validated data, 400 on invalid JSON, and 429 with Retry-After when limited", async () => {
    const schema = z.object({ name: z.string().min(1) });
    const ok = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: JSON.stringify({ name: "Air" }) }),
      schema,
      () => false,
      "slow down",
    );
    expect(ok).toEqual({ data: { name: "Air" } });

    const limited = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: "{}" }),
      schema,
      () => true,
      "slow down",
    );
    expect("errorResponse" in limited && limited.errorResponse.status).toBe(429);
    expect("errorResponse" in limited && limited.errorResponse.headers.get("retry-after")).toBe("60");

    const bad = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: "not-json" }),
      schema,
      () => false,
      "slow down",
    );
    expect("errorResponse" in bad && bad.errorResponse.status).toBe(400);
  });
});

describe("POST /api/chat", () => {
  it("validates chat payload and returns 400 on empty message", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const res = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.2.0.1" },
        body: JSON.stringify({ profile: validProfile, history: [], message: "   " }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 200 with grounded reply and 503 when providers fail", async () => {
    mockGenerateReply.mockResolvedValueOnce({ reply: "Open windows at 14:00.", provider: "kimi" });
    const { POST } = await import("@/app/api/chat/route");

    const okRes = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.2.0.2" },
        body: JSON.stringify({ profile: validProfile, history: [], message: "When to ventilate?" }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ reply: "Open windows at 14:00.", provider: "kimi" });

    mockGenerateReply.mockResolvedValueOnce(null);
    const errRes = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.2.0.2" },
        body: JSON.stringify({ profile: validProfile, history: [], message: "When to ventilate?" }),
      }),
    );
    expect(errRes.status).toBe(503);
  });

  it("rate limits chat after 20 messages per IP", async () => {
    mockGenerateReply.mockResolvedValue({ reply: "Stay indoors.", provider: "groq" });
    const { POST } = await import("@/app/api/chat/route");
    for (let i = 0; i < 20; i++) {
      const r = await POST(
        new Request("http://localhost/api/chat", {
          method: "POST",
          headers: { "x-forwarded-for": "10.2.0.3" },
          body: JSON.stringify({ profile: validProfile, history: [], message: "Safe to jog?" }),
        }),
      );
      expect(r.status).toBe(200);
    }
    const blocked = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.2.0.3" },
        body: JSON.stringify({ profile: validProfile, history: [], message: "Safe to jog?" }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects malformed JSON bodies and oversized chat history with 400", async () => {
    const { POST: planPost } = await import("@/app/api/plan/route");
    const badJsonRes = await planPost(
      new Request("http://localhost/api/plan", {
        method: "POST",
        headers: { "x-forwarded-for": "10.3.0.1" },
        body: "{bad-json",
      }),
    );
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get("cache-control")).toBe("no-store");

    const { POST: chatPost } = await import("@/app/api/chat/route");
    const longHistory = Array.from({ length: 13 }, (_, i) => ({ role: "user", content: `m${i}` }));
    const tooLongRes = await chatPost(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "x-forwarded-for": "10.3.0.2" },
        body: JSON.stringify({ profile: validProfile, history: longHistory, message: "Hi" }),
      }),
    );
    expect(tooLongRes.status).toBe(400);
  });
});

describe("parseApiRequest", () => {
  it("returns validated data, 400 on invalid JSON, and 429 with Retry-After when limited", async () => {
    const schema = z.object({ name: z.string().min(1) });
    const ok = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: JSON.stringify({ name: "Air" }) }),
      schema,
      () => false,
      "slow down",
    );
    expect(ok).toEqual({ data: { name: "Air" } });

    const limited = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: "{}" }),
      schema,
      () => true,
      "slow down",
    );
    expect("errorResponse" in limited && limited.errorResponse.status).toBe(429);
    expect("errorResponse" in limited && limited.errorResponse.headers.get("retry-after")).toBe("60");

    const bad = await parseApiRequest(
      new Request("http://localhost/test", { method: "POST", body: "not-json" }),
      schema,
      () => false,
      "slow down",
    );
    expect("errorResponse" in bad && bad.errorResponse.status).toBe(400);
  });
});
