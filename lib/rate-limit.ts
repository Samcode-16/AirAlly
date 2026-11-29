type Bucket = { count: number; resetAt: number };

export type RateLimiterOptions = {
  limit: number;
  windowMs: number;
  maxEntries?: number;
};

/** Extracts the client IP from standard proxy headers, falling back to `"local"`. */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  return forwarded || realIp || "local";
}

/**
 * Creates a bounded in-memory fixed-window rate limiter.
 * Returns `true` when the caller has exceeded `limit` requests within `windowMs`.
 */
export function createRateLimiter({ limit, windowMs, maxEntries = 1000 }: RateLimiterOptions) {
  const buckets = new Map<string, Bucket>();

  return function isLimited(key: string, now = Date.now()): boolean {
    const existing = buckets.get(key);
    if (!existing || now - existing.resetAt >= windowMs) {
      if (buckets.size >= maxEntries) {
        for (const [entryKey, bucket] of buckets) {
          if (now - bucket.resetAt >= windowMs) buckets.delete(entryKey);
        }
        if (buckets.size >= maxEntries) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) buckets.delete(oldestKey);
        }
      }
      buckets.set(key, { count: 1, resetAt: now });
      return false;
    }

    existing.count += 1;
    return existing.count > limit;
  };
}
