import { NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp } from "./rate-limit";

type RateLimiterFn = (key: string) => boolean;

/**
 * Enforces per-IP rate limiting and validates a JSON request body against `schema`.
 * Returns either `{ data }` or an appropriate HTTP error `NextResponse`.
 */
export async function parseApiRequest<T>(
  req: Request,
  schema: z.ZodType<T>,
  isLimited: RateLimiterFn,
  rateLimitMessage: string,
): Promise<{ data: T } | { errorResponse: NextResponse }> {
  if (isLimited(getClientIp(req))) {
    return {
      errorResponse: NextResponse.json(
        { error: rateLimitMessage },
        { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
      ),
    };
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      errorResponse: NextResponse.json(
        { error: "Invalid input." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return { data: parsed.data };
}
