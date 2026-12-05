import { eq, sql } from "drizzle-orm";
import { requireAdmin, HttpError } from "@/lib/session";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { decrypt } from "@/lib/crypto";
import { verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/ratelimit";
import { writeAudit } from "@/lib/audit";
import { toCsv } from "@/lib/export";

export const dynamic = "force-dynamic";

type ExportRow = {
  id: string; phone_masked: string; phone_enc: string; source: string; total_visits: number;
  last_visit_at: string | null; first_seen_at: string; consent_status: string;
}

async function fetchRows(): Promise<ExportRow[]> {
  const res = await db.execute<ExportRow>(sql`
    SELECT c.id, c.phone_masked, c.phone_enc, c.source, c.consent_status,
           c.first_seen_at::text, c.last_visit_at::text,
           (c.baseline_visits + COALESCE((SELECT count(*) FROM visits v WHERE v.customer_id=c.id),0))::int AS total_visits
    FROM customers c WHERE c.deleted_at IS NULL
    ORDER BY total_visits DESC
  `);
  return res.rows as unknown as ExportRow[];
}

// GET /api/export?masked=1 -> masked CSV. Admin. Audited.
export async function GET() {
  try {
    const admin = await requireAdmin();
    const rows = await fetchRows();
    const csv = toCsv(
      ["number_masked", "visits", "source", "first_seen", "last_visit", "consent"],
      rows.map((r) => [r.phone_masked, r.total_visits, r.source, r.first_seen_at, r.last_visit_at ?? "", r.consent_status]),
    );
    await writeAudit(admin.id, "export_csv", null, { full: false, rows: rows.length });
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="foodplanks-masked-${new Date().toISOString().slice(0, 10)}.csv"`,
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "error" }), { status });
  }
}

// POST /api/export { full: true, password } -> full-number CSV. Re-enter admin password. Audited.
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json().catch(() => ({}));
    const password = typeof body?.password === "string" ? body.password : "";

    // Throttle password re-entry so a stolen admin session can't brute-force it.
    const rl = await checkRateLimit(`export:${admin.id}`, 5, 60);
    if (!rl.success) {
      return new Response(JSON.stringify({ error: "Too many attempts. Try again shortly." }), { status: 429 });
    }

    // Re-enter admin password for full-number export. Spec §8.5.
    const [me] = await db.select().from(users).where(eq(users.id, admin.id)).limit(1);
    const ok = me ? await verifyPassword(me.passwordHash, password) : false;
    if (!ok) {
      await writeAudit(admin.id, "export_full_denied", null, null);
      return new Response(JSON.stringify({ error: "Incorrect password" }), { status: 403 });
    }

    const rows = await fetchRows();
    const csv = toCsv(
      ["number", "visits", "source", "first_seen", "last_visit", "consent"],
      rows.map((r) => {
        let phone = "";
        try { phone = decrypt(r.phone_enc); } catch { phone = ""; }
        return [phone, r.total_visits, r.source, r.first_seen_at, r.last_visit_at ?? "", r.consent_status];
      }),
    );
    await writeAudit(admin.id, "export_csv", null, { full: true, rows: rows.length });
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="foodplanks-full-${new Date().toISOString().slice(0, 10)}.csv"`,
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "error" }), { status });
  }
}
