import { NextResponse } from "next/server";
import { z } from "zod";
import { getAir } from "@/lib/air";
import { parseApiRequest } from "@/lib/api";
import { buildChatPrompt, ChatProfile, generateReply, MAX_CHAT_HISTORY, Turn } from "@/lib/chat";
import { createRateLimiter } from "@/lib/rate-limit";

const ChatRequestSchema = z.object({
  profile: ChatProfile,
  history: z.array(Turn).max(MAX_CHAT_HISTORY),
  message: z.string().trim().min(1).max(500),
});

const isLimited = createRateLimiter({ limit: 20, windowMs: 60_000 });

export const maxDuration = 60;

export async function POST(req: Request) {
  const parsed = await parseApiRequest(
    req,
    ChatRequestSchema,
    isLimited,
    "Too many messages, try again in a minute.",
  );
  if ("errorResponse" in parsed) return parsed.errorResponse;

  // Air data is re-fetched server-side (cached), so the client cannot spoof the grounding facts.
  const { profile, history, message } = parsed.data;
  const air = await getAir(profile.city);
  const result = await generateReply(buildChatPrompt(air, profile, history, message));
  if (!result) {
    return NextResponse.json(
      { error: "AI is unavailable right now. Check your API keys and try again." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
