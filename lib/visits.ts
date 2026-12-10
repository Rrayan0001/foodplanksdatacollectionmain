// Core counting logic. Spec §4.2 + reference §7.
// display_count = baseline_visits + number_of_valid_visit_rows.
// Repeat entries inside the visit window (default 6h) are ignored for counting.
// Double-tap race prevented with a Postgres advisory lock on the phone hash.
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db, type DB } from "./db";
import { entryAttempts, type EntryOutcome } from "./schema";
import { normalisePhone, mask } from "./phone";
import { phoneHash, encrypt } from "./crypto";
import { getVisitWindowHours } from "./settings";
import { parseDateOfBirth } from "./dob";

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
  date_of_birth: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().refine((v) => parseDateOfBirth(v) !== null, "Enter a valid date of birth").optional(),
  ),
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
  dateOfBirth?: string | null;
}

// Insert a customer if new; ignore if inside visit window; honour opted_out + anonymised.
// Returns outcome. Staff UI distinguishes genuine returning guests only.
//
// The whole read-modify-write is done in ONE SQL statement (CTEs) rather than
// a sequence of round-trips. Neon is remote (~250ms per round-trip), so this
// turns ~8 sequential queries into a lock + 1 statement.
export async function recordVisit(input: RecordVisitInput): Promise<EntryOutcome> {
  const hash = phoneHash(input.e164);
  const windowH = await getVisitWindowHours();
  const encrypted = encrypt(input.e164);
  const masked = mask(input.e164);
  const last4 = input.e164.slice(-4);

  return db.transaction(async (tx) => {
    // Serialise concurrent submissions for the same number. Must be its own
    // statement so the next statement takes a fresh snapshot after the lock.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${hash}))`);

    const res = await tx.execute<{ outcome: EntryOutcome }>(sql`
      WITH existing AS (
        SELECT id, consent_status, deleted_at
        FROM customers WHERE phone_hash = ${hash} LIMIT 1
      ),
      ins_customer AS (
        INSERT INTO customers
          (phone_hash, phone_enc, phone_masked, phone_last4, first_name, date_of_birth, source, baseline_visits, consent_status, consent_at)
        SELECT ${hash}, ${encrypted}, ${masked}, ${last4}, ${input.firstName || null}, ${input.dateOfBirth || null}, 'portal', 0, 'notice_given', now()
        WHERE NOT EXISTS (SELECT 1 FROM existing)
        RETURNING id, consent_status, deleted_at, true AS created
      ),
      cust AS (
        SELECT id, consent_status, deleted_at, false AS created FROM existing
        UNION ALL
        SELECT id, consent_status, deleted_at, created FROM ins_customer
      ),
      upd_dob AS (
        UPDATE customers c
        SET date_of_birth = ${input.dateOfBirth || null}
        WHERE c.id IN (SELECT id FROM cust)
          AND ${input.dateOfBirth || null}::date IS NOT NULL
          AND c.date_of_birth IS NULL
        RETURNING c.id
      ),
      decided AS (
        SELECT c.id,
          CASE
            WHEN c.created THEN 'new_customer'
            WHEN c.consent_status = 'opted_out' OR c.deleted_at IS NOT NULL THEN 'duplicate_in_window'
            WHEN EXISTS (
              SELECT 1 FROM visits v
              WHERE v.customer_id = c.id
                AND v.visited_at > now() - make_interval(hours => ${windowH})
            ) THEN 'duplicate_in_window'
            ELSE 'new_visit'
          END AS outcome
        FROM cust c
      ),
      ins_visit AS (
        INSERT INTO visits (customer_id, captured_by, channel, table_no, party_size)
        SELECT id, ${input.userId}, ${input.channel}, ${input.tableNo || null}, ${input.partySize ?? null}
        FROM decided
        WHERE outcome IN ('new_customer', 'new_visit')
        RETURNING customer_id
      ),
      upd_customer AS (
        UPDATE customers SET last_visit_at = now()
        WHERE id IN (SELECT customer_id FROM ins_visit)
        RETURNING id
      ),
      ins_attempt AS (
        INSERT INTO entry_attempts (user_id, phone_hash, outcome)
        SELECT ${input.userId}, ${hash}, outcome FROM decided
        RETURNING outcome
      )
      SELECT outcome FROM decided
    `);

    return (res.rows[0] as { outcome: EntryOutcome }).outcome;
  });
}

// Normalise raw phone then record. Returns outcome so the caller can pick a
// friendly message; counts are never exposed.
export async function submitEntryCore(
  userId: string,
  channel: "staff" | "qr",
  raw: { phone: string; table?: string | null; party?: number | null; name?: string | null; dateOfBirth?: string | null },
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
    dateOfBirth: raw.dateOfBirth ? parseDateOfBirth(raw.dateOfBirth) : null,
  });

  return { ok: true, outcome };
}
