// Data retention. Spec §10.5: monthly job anonymises customers with no visit
// for 24+ months (and legacy imports with no consent after a period). Keeps hash.
import { sql } from "drizzle-orm";
import { db } from "./db";
import { getSettingNumber } from "./settings";

export interface RetentionResult { anonymised: number; months: number }

export async function runRetentionCleanup(): Promise<RetentionResult> {
  const months = await getSettingNumber("retention_months", 24);

  const res = await db.execute<{ count: number }>(sql`
    WITH stale AS (
      SELECT c.id
      FROM customers c
      WHERE c.deleted_at IS NULL
        AND c.consent_status <> 'opted_out'
        AND (
          COALESCE(c.last_visit_at, c.first_seen_at) < now() - make_interval(months => ${months})
        )
        AND NOT EXISTS (
          SELECT 1 FROM visits v WHERE v.customer_id=c.id AND v.visited_at >= now() - make_interval(months => ${months})
        )
    ), upd AS (
      UPDATE customers c
      SET phone_enc = '', phone_masked = 'xxxxxxxxxx', phone_last4 = '', first_name = NULL,
          date_of_birth = NULL, consent_status = 'opted_out', deleted_at = now()
      FROM stale s WHERE c.id = s.id
      RETURNING c.id
    )
    SELECT count(*)::int AS count FROM upd
  `);

  const anonymised = Number((res.rows?.[0] as { count?: number } | undefined)?.count ?? 0);

  // Housekeeping for transient tables that otherwise grow without bound.
  await db.execute(sql`DELETE FROM login_attempts WHERE created_at < now() - interval '90 days'`);
  await db.execute(sql`DELETE FROM rate_limit WHERE expires_at < now()`);

  return { anonymised, months };
}
