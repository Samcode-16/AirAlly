import { NextResponse } from "next/server";
import { z } from "zod";
import { getAir } from "@/lib/air";
import { buildChatPrompt, ChatProfile, generateReply, Turn } from "@/lib/chat";
import { createRateLimiter, getClientIp } from "@/lib/rate-limit";

const ChatRequestSchema = z.object({
  profile: ChatProfile,
  history: z.array(Turn).max(12),
  message: z.string().trim().min(1).max(500),
});

const isLimited = createRateLimiter({ limit: 20, windowMs: 60_000 });

export const maxDuration = 60;

export async function POST(req: Request) {
  if (isLimited(getClientIp(req))) {
    return NextResponse.json({ error: "Too many messages, try again in a minute." }, { status: 429 });
  }

  const parsed = ChatRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });

  // Air data is re-fetched server-side (cached), so the client cannot spoof the grounding facts.
  const { profile, history, message } = parsed.data;
  const air = await getAir(profile.city);
  const result = await generateReply(buildChatPrompt(air, profile, history, message));
  if (!result) {
    return NextResponse.json(
      { error: "AI is unavailable right now. Check your API keys and try again." },
      { status: 503 },
    );
  }
  return NextResponse.json(result);
}
