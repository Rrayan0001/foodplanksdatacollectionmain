// Analytics queries. Spec §8.3 + reference §13. Times bucketed in Asia/Kolkata.
import { sql } from "drizzle-orm";
import { db } from "./db";
import { TIMEZONE } from "./constants";
import { getVisitWindowHours } from "./settings";

const TZ = TIMEZONE;

export interface Kpis {
  totalCustomers: number;
  legacyTotal: number;
  legacyReturned: number;
  legacyReturnRate: number;
  portalNew: number;
  repeatGuests: number;
  overallReturnRate: number;
  todayEntries: number;
  legacyNotSeen: number;
}

export async function getKpis(): Promise<Kpis> {
  const [c] = (
    await db.execute<{
      total_customers: number;
      legacy_total: number;
      legacy_returned: number;
      portal_new: number;
      repeat_guests: number;
    }>(sql`
      SELECT
        COUNT(*) FILTER (WHERE c.deleted_at IS NULL)::int AS total_customers,
        COUNT(*) FILTER (WHERE c.deleted_at IS NULL AND c.source='legacy_import')::int AS legacy_total,
        COUNT(*) FILTER (WHERE c.deleted_at IS NULL AND c.source='legacy_import'
              AND EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=c.id))::int AS legacy_returned,
        COUNT(*) FILTER (WHERE c.deleted_at IS NULL AND c.source='portal')::int AS portal_new,
        COUNT(*) FILTER (WHERE c.deleted_at IS NULL
              AND c.baseline_visits + COALESCE((SELECT count(*) FROM visits v WHERE v.customer_id=c.id),0) >= 2)::int AS repeat_guests
      FROM customers c
    `)
  ).rows as { total_customers: number; legacy_total: number; legacy_returned: number; portal_new: number; repeat_guests: number }[];

  const [t] = (
    await db.execute<{ n: number }>(sql`
      SELECT count(*)::int n FROM visits
      WHERE (visited_at AT TIME ZONE ${TZ})::date = (now() AT TIME ZONE ${TZ})::date
    `)
  ).rows as { n: number }[];

  const total = c?.total_customers ?? 0;
  const legacyTotal = c?.legacy_total ?? 0;
  const legacyReturned = c?.legacy_returned ?? 0;
  const repeat = c?.repeat_guests ?? 0;

  return {
    totalCustomers: total,
    legacyTotal,
    legacyReturned,
    legacyReturnRate: legacyTotal ? legacyReturned / legacyTotal : 0,
    portalNew: c?.portal_new ?? 0,
    repeatGuests: repeat,
    overallReturnRate: total ? repeat / total : 0,
    todayEntries: t?.n ?? 0,
    legacyNotSeen: legacyTotal - legacyReturned,
  };
}

export interface DayPoint { day: string; entries: number }
export async function entriesPerDay(days = 30): Promise<DayPoint[]> {
  const rows = (
    await db.execute<{ day: string; entries: number }>(sql`
      SELECT (visited_at AT TIME ZONE ${TZ})::date::text AS day, count(*)::int AS entries
      FROM visits
      WHERE visited_at > now() - make_interval(days => ${days})
      GROUP BY 1 ORDER BY 1
    `)
  ).rows as { day: string; entries: number }[];
  return rows;
}

export interface NewReturningPoint { day: string; newGuests: number; returning: number }
export async function newVsReturningPerDay(days = 30): Promise<NewReturningPoint[]> {
  const rows = (
    await db.execute<{ day: string; new_guests: number; returning: number }>(sql`
      WITH ranked AS (
        SELECT v.visited_at, v.customer_id,
               ROW_NUMBER() OVER (PARTITION BY v.customer_id ORDER BY v.visited_at) AS rn,
               c.baseline_visits, c.source
        FROM visits v JOIN customers c ON c.id = v.customer_id
      )
      SELECT (visited_at AT TIME ZONE ${TZ})::date::text AS day,
             COUNT(*) FILTER (WHERE rn=1 AND baseline_visits=0 AND source='portal')::int AS new_guests,
             COUNT(*) FILTER (WHERE NOT (rn=1 AND baseline_visits=0 AND source='portal'))::int AS returning
      FROM ranked
      WHERE visited_at > now() - make_interval(days => ${days})
      GROUP BY 1 ORDER BY 1
    `)
  ).rows as { day: string; new_guests: number; returning: number }[];
  return rows.map((r) => ({ day: r.day, newGuests: r.new_guests, returning: r.returning }));
}

export interface FrequencyBucket { bucket: string; count: number }
export async function visitFrequency(): Promise<FrequencyBucket[]> {
  const rows = (
    await db.execute<{ bucket: string; count: number }>(sql`
      WITH counts AS (
        SELECT c.id, c.baseline_visits + COUNT(v.id)::int AS total
        FROM customers c LEFT JOIN visits v ON v.customer_id=c.id
        WHERE c.deleted_at IS NULL
        GROUP BY c.id, c.baseline_visits
      ), bucketed AS (
        SELECT CASE WHEN total <= 1 THEN '1' WHEN total=2 THEN '2' WHEN total=3 THEN '3' WHEN total=4 THEN '4' ELSE '5+' END bucket
        FROM counts
      )
      SELECT bucket, count(*)::int AS count FROM bucketed GROUP BY bucket
    `)
  ).rows as { bucket: string; count: number }[];
  const order = ["1", "2", "3", "4", "5+"];
  const map = new Map(rows.map((r) => [r.bucket, r.count]));
  return order.map((b) => ({ bucket: b, count: map.get(b) ?? 0 }));
}

export interface CohortRow {
  cohort: string; cohortSize: number; returned14d: number; returned30d: number; returned60d: number;
}
export async function retentionCohorts(): Promise<CohortRow[]> {
  const windowH = await getVisitWindowHours();
  const rows = (
    await db.execute<{
      cohort: string; cohort_size: number; returned_14d: number; returned_30d: number; returned_60d: number;
    }>(sql`
      WITH first_visit AS (
        SELECT v.customer_id, MIN(v.visited_at) AS first_at
        FROM visits v JOIN customers c ON c.id=v.customer_id AND c.deleted_at IS NULL
        GROUP BY v.customer_id
      )
      SELECT to_char(date_trunc('week', f.first_at AT TIME ZONE ${TZ}), 'YYYY-MM-DD') AS cohort,
        COUNT(*)::int AS cohort_size,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=f.customer_id
              AND v.visited_at > f.first_at + make_interval(hours => ${windowH}) AND v.visited_at <= f.first_at + interval '14 days'))::int AS returned_14d,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=f.customer_id
              AND v.visited_at > f.first_at + make_interval(hours => ${windowH}) AND v.visited_at <= f.first_at + interval '30 days'))::int AS returned_30d,
        COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=f.customer_id
              AND v.visited_at > f.first_at + make_interval(hours => ${windowH}) AND v.visited_at <= f.first_at + interval '60 days'))::int AS returned_60d
      FROM first_visit f GROUP BY 1 ORDER BY 1
    `)
  ).rows as { cohort: string; cohort_size: number; returned_14d: number; returned_30d: number; returned_60d: number }[];
  return rows.map((r) => ({
    cohort: r.cohort, cohortSize: r.cohort_size,
    returned14d: r.returned_14d, returned30d: r.returned_30d, returned60d: r.returned_60d,
  }));
}

export interface WeekdayPoint { dow: number; label: string; count: number }
export async function busiestWeekdays(): Promise<WeekdayPoint[]> {
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows = (
    await db.execute<{ dow: number; count: number }>(sql`
      SELECT EXTRACT(DOW FROM visited_at AT TIME ZONE ${TZ})::int AS dow, count(*)::int AS count
      FROM visits GROUP BY 1
    `)
  ).rows as { dow: number; count: number }[];
  const map = new Map(rows.map((r) => [r.dow, r.count]));
  return labels.map((label, dow) => ({ dow, label, count: map.get(dow) ?? 0 }));
}

export interface HourPoint { hour: number; count: number }
export async function busiestHours(): Promise<HourPoint[]> {
  const rows = (
    await db.execute<{ hour: number; count: number }>(sql`
      SELECT EXTRACT(HOUR FROM visited_at AT TIME ZONE ${TZ})::int AS hour, count(*)::int AS count
      FROM visits GROUP BY 1 ORDER BY 1
    `)
  ).rows as { hour: number; count: number }[];
  const map = new Map(rows.map((r) => [r.hour, r.count]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, count: map.get(hour) ?? 0 }));
}

export interface CaptureRatePoint { day: string; entries: number; bills: number | null; covers: number | null; captureRate: number | null }
export async function captureRate(days = 30): Promise<CaptureRatePoint[]> {
  const rows = (
    await db.execute<{ day: string; entries: number; total_bills: number | null; total_covers: number | null }>(sql`
      WITH e AS (
        SELECT (visited_at AT TIME ZONE ${TZ})::date AS day, count(*)::int AS entries
        FROM visits WHERE visited_at > now() - make_interval(days => ${days}) GROUP BY 1
      )
      SELECT COALESCE(e.day, d.stat_date)::text AS day, COALESCE(e.entries,0)::int AS entries,
             d.total_bills, d.total_covers
      FROM e FULL JOIN daily_stats d ON d.stat_date = e.day
      ORDER BY 1
    `)
  ).rows as { day: string; entries: number; total_bills: number | null; total_covers: number | null }[];
  return rows.map((r) => ({
    day: r.day, entries: r.entries, bills: r.total_bills, covers: r.total_covers,
    captureRate: r.total_bills ? r.entries / r.total_bills : null,
  }));
}

export interface StaffStat {
  userId: string; username: string; displayName: string;
  entries: number; duplicates: number; invalid: number; totalAttempts: number;
  duplicateRate: number; invalidRate: number; entriesPerHour: number; suspicious: boolean;
}
export async function staffStats(): Promise<StaffStat[]> {
  const rows = (
    await db.execute<{
      user_id: string; username: string; display_name: string;
      entries: number; duplicates: number; invalid: number; total_attempts: number;
      span_hours: number;
    }>(sql`
      WITH att AS (
        SELECT user_id,
               count(*) FILTER (WHERE outcome IN ('new_customer','new_visit'))::int AS entries_att,
               count(*) FILTER (WHERE outcome='duplicate_in_window')::int AS duplicates,
               count(*) FILTER (WHERE outcome='invalid')::int AS invalid,
               count(*)::int AS total_attempts,
               GREATEST(1, EXTRACT(EPOCH FROM (max(created_at)-min(created_at)))/3600)::float AS span_hours
        FROM entry_attempts WHERE user_id IS NOT NULL GROUP BY user_id
      ), vis AS (
        SELECT captured_by, count(*)::int entries FROM visits GROUP BY captured_by
      )
      SELECT u.id AS user_id, u.username, u.display_name,
             COALESCE(v.entries,0)::int AS entries,
             COALESCE(a.duplicates,0)::int AS duplicates,
             COALESCE(a.invalid,0)::int AS invalid,
             COALESCE(a.total_attempts,0)::int AS total_attempts,
             COALESCE(a.span_hours,1)::float AS span_hours
      FROM users u
      LEFT JOIN att a ON a.user_id=u.id
      LEFT JOIN vis v ON v.captured_by=u.id
      WHERE u.is_system = false
      ORDER BY entries DESC
    `)
  ).rows as { user_id: string; username: string; display_name: string; entries: number; duplicates: number; invalid: number; total_attempts: number; span_hours: number }[];

  return rows.map((r) => {
    const totalAttempts = r.total_attempts || 0;
    const duplicateRate = totalAttempts ? r.duplicates / totalAttempts : 0;
    const invalidRate = totalAttempts ? r.invalid / totalAttempts : 0;
    const entriesPerHour = r.entries / Math.max(1, r.span_hours);
    // Flag unusual patterns, e.g. high invalid rate. Spec §8.3.
    const suspicious = invalidRate >= 0.4 && totalAttempts >= 5;
    return {
      userId: r.user_id, username: r.username, displayName: r.display_name,
      entries: r.entries, duplicates: r.duplicates, invalid: r.invalid, totalAttempts,
      duplicateRate, invalidRate, entriesPerHour, suspicious,
    };
  });
}
