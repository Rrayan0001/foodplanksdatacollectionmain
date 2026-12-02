import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Health check. Spec §12. No auth; returns DB status only.
export async function GET() {
  let dbOk = false;
  try {
    await db.execute(sql`SELECT 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }
  return Response.json(
    { ok: dbOk, db: dbOk, time: new Date().toISOString() },
    { status: dbOk ? 200 : 503, headers: { "X-Robots-Tag": "noindex" } },
  );
}
