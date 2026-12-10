import { generateBirthdayReminders } from "@/lib/birthdays";
import { safeEqual } from "@/lib/crypto";
import { db } from "@/lib/db";
import { auditLog } from "@/lib/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return new Response("CRON_SECRET not configured", { status: 503 });
  }
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : req.headers.get("x-cron-secret") ?? "";
  if (!safeEqual(token, secret)) return new Response("Unauthorized", { status: 401 });

  const result = await generateBirthdayReminders();
  await db.insert(auditLog).values({ userId: null, action: "birthday_reminders", meta: result }).catch(() => {});
  return Response.json({ ok: true, ...result }, { headers: { "X-Robots-Tag": "noindex" } });
}
