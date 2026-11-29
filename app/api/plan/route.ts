import { NextResponse } from "next/server";
import { getAir } from "@/lib/air";
import { parseApiRequest } from "@/lib/api";
import { generatePlan } from "@/lib/llm";
import { PlanRequestSchema } from "@/lib/profile";
import { buildFacts, buildPrompt } from "@/lib/prompt";
import { createRateLimiter } from "@/lib/rate-limit";

const isLimited = createRateLimiter({ limit: 8, windowMs: 60_000 });

export const maxDuration = 60;

export async function POST(req: Request) {
  const parsed = await parseApiRequest(
    req,
    PlanRequestSchema,
    isLimited,
    "Too many requests, try again in a minute.",
  );
  if ("errorResponse" in parsed) return parsed.errorResponse;

  const air = await getAir(parsed.data.city);
  const facts = buildFacts(air);
  const result = await generatePlan(buildPrompt(air, parsed.data));
  return NextResponse.json(
    {
      air,
      facts,
      plan: result?.plan ?? null,
      provider: result?.provider ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
