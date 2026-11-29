import { NextResponse } from "next/server";
import { getAir } from "@/lib/air";
import { generatePlan } from "@/lib/llm";
import { PlanRequestSchema } from "@/lib/profile";
import { buildFacts, buildPrompt } from "@/lib/prompt";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

const isLimited = createRateLimiter({ limit: 8, windowMs: 60_000 });

export const maxDuration = 60;

export async function POST(req: Request) {
  if (isLimited(getClientIp(req))) {
    return NextResponse.json({ error: "Too many requests, try again in a minute." }, { status: 429 });
  }

  const parsed = PlanRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });

  const air = await getAir(parsed.data.city);
  const facts = buildFacts(air);
  const result = await generatePlan(buildPrompt(air, parsed.data));
  return NextResponse.json({
    air,
    facts,
    plan: result?.plan ?? null,
    provider: result?.provider ?? null,
  });
}
