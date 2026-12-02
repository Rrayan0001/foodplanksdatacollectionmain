// DB-table rate limiting (spec §5: "Upstash Ratelimit (or DB table)", §11).
// Fixed-window counter. key e.g. `entry:<userId>`, `login:<username>:<ip>`.
import { sql } from "drizzle-orm";
import { db } from "./db";

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: Date;
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = new Date();
  const windowMs = windowSeconds * 1000;
  const windowStart = Math.floor(now.getTime() / windowMs) * windowMs;
  const expiresAt = new Date(windowStart + windowMs);
  const bucketKey = `${key}:${windowStart}`;

  // Atomic upsert + increment, return new count.
  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limit (key, count, expires_at)
    VALUES (${bucketKey}, 1, ${expiresAt.toISOString()})
    ON CONFLICT (key) DO UPDATE SET count = rate_limit.count + 1
    RETURNING count
  `);
  const count = Number((result.rows?.[0] as { count: number } | undefined)?.count ?? 1);

  // Opportunistic cleanup of expired buckets.
  db.execute(sql`DELETE FROM rate_limit WHERE expires_at < now()`).catch(() => {});

  return {
    success: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt: expiresAt,
  };
}
