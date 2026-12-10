"use server";

import { requireStaffOrAdmin, HttpError } from "@/lib/session";
import { checkRateLimit } from "@/lib/ratelimit";
import { logAttempt, EntrySchema, submitEntryCore, SAVED_MESSAGE, RETURNING_MESSAGE } from "@/lib/visits";
import { SUBMIT_RATE_LIMIT_PER_MIN } from "@/lib/constants";
import { normalisePhone } from "@/lib/phone";
import { parseDateOfBirth } from "@/lib/dob";

export interface EntryResult {
  ok: boolean;
  message?: string;
  error?: string;
}

// Staff submit. Spec §7. A known guest is shown as "Returning guest ✓",
// including repeats inside the visit window. Counts are never exposed.
export async function submitEntry(formData: FormData): Promise<EntryResult> {
  try {
    const user = await requireStaffOrAdmin();

    // Rate limit: 30/min per user (spec §11 + reference §7).
    const rl = await checkRateLimit(`entry:${user.id}`, SUBMIT_RATE_LIMIT_PER_MIN, 60);
    if (!rl.success) {
      await logAttempt(user.id, null, "rate_limited");
      return { ok: false, error: "Too many entries. Please slow down." };
    }

    const parsed = EntrySchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid 10-digit mobile number" };
    if (parsed.data.consent !== true) return { ok: false, error: "Please confirm the guest agreed" };

    const e164 = normalisePhone(parsed.data.phone);
    if (!e164) {
      await logAttempt(user.id, null, "invalid");
      return { ok: false, error: "Enter a valid 10-digit mobile number" };
    }

    const result = await submitEntryCore(user.id, "staff", {
      phone: e164,
      table: parsed.data.table ?? null,
      party: parsed.data.party ?? null,
      name: parsed.data.name ?? null,
      dateOfBirth: parseDateOfBirth(parsed.data.date_of_birth) ?? null,
    });

    if (!result.ok) return { ok: false, error: result.error };

    return { ok: true, message: result.outcome === "new_customer" ? SAVED_MESSAGE : RETURNING_MESSAGE };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

// Optional: staff's own entry count today. Only available if admin enabled `staff_self_count`. Spec §3.
export async function getMyTodayCount(): Promise<number> {
  const { requireStaffOrAdmin } = await import("@/lib/session");
  const user = await requireStaffOrAdmin();
  const { getSetting } = await import("@/lib/settings");
  if ((await getSetting("staff_self_count")) !== "1") return 0;
  const { db } = await import("@/lib/db");
  const { visits } = await import("@/lib/schema");
  const { sql, eq, and } = await import("drizzle-orm");
  const res = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(visits)
    .where(
      and(
        eq(visits.capturedBy, user.id),
        sql`(${visits.visitedAt} AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date`,
      ),
    );
  return res[0]?.n ?? 0;
}
