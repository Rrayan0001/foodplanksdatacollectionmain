// Core counting logic. Spec §4.2 + reference §7.
// display_count = baseline_visits + number_of_valid_visit_rows.
// Repeat entries inside the visit window (default 6h) are ignored for counting.
// Double-tap race prevented with a Postgres advisory lock on the phone hash.
import { z } from "zod";
import { sql, eq } from "drizzle-orm";
import { db, type DB } from "./db";
import { customers, visits, entryAttempts, type EntryOutcome } from "./schema";
import { normalisePhone, mask } from "./phone";
import { phoneHash, encrypt } from "./crypto";
import { getVisitWindowHours } from "./settings";

export const EntrySchema = z.object({
  phone: z.string().trim().min(1, "Enter a valid 10-digit mobile number").max(30),
  consent: z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? true : v === "on" || v === "true" || v === true),
    z.boolean(),
  ),
  table: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().max(20).optional()),
  party: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.coerce.number().int().min(1).max(50).optional(),
  ),
  name: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().trim().max(80).optional()),
});

export type EntryInput = z.infer<typeof EntrySchema>;

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

export async function logAttempt(
  userId: string | null,
  phoneHashValue: string | null,
  outcome: EntryOutcome,
  tx?: Tx,
): Promise<void> {
  const exec = tx ?? db;
  await exec.insert(entryAttempts).values({ userId, phoneHash: phoneHashValue, outcome });
}

export const SAVED_MESSAGE = "Saved ✓";
export const RETURNING_MESSAGE = "Returning guest ✓";

// Pure counting decision. Spec §4.2 (testable without a DB).
export function decideOutcome(input: {
  exists: boolean;
  consentStatus?: string | null;
  deletedAt?: Date | null;
  recentVisitInWindow: boolean;
}): EntryOutcome {
  if (!input.exists) return "new_customer";
  if (input.consentStatus === "opted_out" || input.deletedAt) return "duplicate_in_window";
  return input.recentVisitInWindow ? "duplicate_in_window" : "new_visit";
}

export interface RecordVisitInput {
  userId: string;
  channel: "staff" | "qr";
  e164: string;
  tableNo?: string | null;
  partySize?: number | null;
  firstName?: string | null;
}

// Insert a customer if new; ignore if inside visit window; honour opted_out + anonymised.
// Returns outcome. Staff UI distinguishes genuine returning guests only.
export async function recordVisit(input: RecordVisitInput): Promise<EntryOutcome> {
  const hash = phoneHash(input.e164);
  const windowH = await getVisitWindowHours();

  return db.transaction(async (tx) => {
    // Prevent double-tap / concurrent insert race for the same number.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${hash}))`);

    let [c] = await tx.select().from(customers).where(eq(customers.phoneHash, hash)).limit(1);

    let outcome: EntryOutcome;

    if (!c) {
      [c] = await tx
        .insert(customers)
        .values({
          phoneHash: hash,
          phoneEnc: encrypt(input.e164),
          phoneMasked: mask(input.e164),
          phoneLast4: input.e164.slice(-4),
          firstName: input.firstName || null,
          source: "portal",
          baselineVisits: 0,
          consentStatus: "notice_given",
          consentAt: new Date(),
        })
        .returning();
      outcome = "new_customer";
    } else {
      const recent = await tx.execute(sql`
        SELECT 1 FROM visits
        WHERE customer_id = ${c.id}
          AND visited_at > now() - make_interval(hours => ${windowH})
        LIMIT 1
      `);
      outcome = decideOutcome({
        exists: true,
        consentStatus: c.consentStatus,
        deletedAt: c.deletedAt,
        recentVisitInWindow: recent.rows.length > 0,
      });
    }

    if (outcome !== "duplicate_in_window" && c) {
      await tx.insert(visits).values({
        customerId: c.id,
        capturedBy: input.userId,
        channel: input.channel,
        tableNo: input.tableNo || null,
        partySize: input.partySize ?? null,
      });
      await tx.update(customers).set({ lastVisitAt: new Date() }).where(eq(customers.id, c.id));
    }

    await tx.insert(entryAttempts).values({ userId: input.userId, phoneHash: hash, outcome });
    return outcome;
  });
}

// Normalise raw phone then record. Returns outcome so the caller can pick a
// friendly message; counts are never exposed.
export async function submitEntryCore(
  userId: string,
  channel: "staff" | "qr",
  raw: { phone: string; table?: string | null; party?: number | null; name?: string | null },
): Promise<{ ok: boolean; error?: string; outcome?: EntryOutcome }> {
  const e164 = normalisePhone(raw.phone);
  if (!e164) return { ok: false, error: "Enter a valid 10-digit mobile number" };

  let partySize: number | null = null;
  if (raw.party != null && raw.party !== ("" as unknown as number)) {
    const p = Number(raw.party);
    if (Number.isFinite(p)) partySize = Math.max(1, Math.min(50, Math.trunc(p)));
  }

  const outcome = await recordVisit({
    userId,
    channel,
    e164,
    tableNo: raw.table ? raw.table.trim() : null,
    partySize,
    firstName: raw.name ? raw.name.trim() : null,
  });

  return { ok: true, outcome };
}
