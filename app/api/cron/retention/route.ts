import { runRetentionCleanup } from "@/lib/retention";
import { safeEqual } from "@/lib/crypto";
import { db } from "@/lib/db";
import { auditLog } from "@/lib/schema";

export const dynamic = "force-dynamic";

// Monthly cron. Spec §10.5. Protect with CRON_SECRET.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  // Fail closed: never allow unauthenticated mass anonymisation.
  if (!secret || secret.length < 16) {
    return new Response("CRON_SECRET not configured", { status: 503 });
  }
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : req.headers.get("x-cron-secret") ?? "";
  if (!safeEqual(token, secret)) return new Response("Unauthorized", { status: 401 });
  const result = await runRetentionCleanup();
  await db.insert(auditLog).values({ userId: null, action: "retention_cleanup", meta: result }).catch(() => {});
  return Response.json({ ok: true, ...result }, { headers: { "X-Robots-Tag": "noindex" } });
}
