import { and, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { db } from "./db";
import { birthdayReminders, customers } from "./schema";
import {
  BIRTHDAY_LOOKAHEAD_DAYS,
  addDays,
  daysBetween,
  nextBirthday,
  todayIst,
} from "./dob";

export interface PendingBirthday {
  customerId: string;
  firstName: string | null;
  phoneMasked: string;
  reminderDate: string;
  daysAway: number;
  done: boolean;
}

export async function getPendingBirthdays(now: Date = new Date()): Promise<PendingBirthday[]> {
  const today = todayIst(now);
  const until = addDays(today, BIRTHDAY_LOOKAHEAD_DAYS - 1);

  const rows = await db
    .select({
      id: customers.id,
      firstName: customers.firstName,
      phoneMasked: customers.phoneMasked,
      dateOfBirth: customers.dateOfBirth,
    })
    .from(customers)
    .where(
      and(
        isNotNull(customers.dateOfBirth),
        isNull(customers.deletedAt),
        ne(customers.consentStatus, "opted_out"),
      ),
    );

  const candidates = rows.flatMap((row) => {
    if (!row.dateOfBirth) return [];
    const reminderDate = nextBirthday(row.dateOfBirth, today);
    if (!reminderDate || reminderDate < today || reminderDate > until) return [];
    return [{
      customerId: row.id,
      firstName: row.firstName,
      phoneMasked: row.phoneMasked,
      reminderDate,
      daysAway: daysBetween(today, reminderDate),
    }];
  });

  if (candidates.length === 0) return [];

  const doneRows = (
    await db.execute<{ customer_id: string; reminder_date: string }>(sql`
      SELECT customer_id, reminder_date::text
      FROM birthday_reminders
      WHERE notified_at IS NOT NULL
        AND customer_id IN (
          SELECT (jsonb_array_elements_text(${JSON.stringify(candidates.map((c) => c.customerId))}::jsonb))::uuid
        )
    `)
  ).rows;
  const done = new Set(doneRows.map((r) => `${r.customer_id}:${r.reminder_date}`));

  return candidates
    .map((c) => ({ ...c, done: done.has(`${c.customerId}:${c.reminderDate}`) }))
    .sort((a, b) =>
      a.reminderDate.localeCompare(b.reminderDate) ||
      (a.firstName ?? "").localeCompare(b.firstName ?? ""),
    );
}

export async function getBirthdayCaptureCount(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(customers)
    .where(and(isNotNull(customers.dateOfBirth), isNull(customers.deletedAt)));
  return row?.n ?? 0;
}

export async function generateBirthdayReminders(
  days: number = BIRTHDAY_LOOKAHEAD_DAYS,
  now: Date = new Date(),
): Promise<{ created: number; windowDays: number }> {
  const today = todayIst(now);
  const until = addDays(today, days - 1);
  const rows = await db
    .select({ id: customers.id, dateOfBirth: customers.dateOfBirth })
    .from(customers)
    .where(
      and(
        isNotNull(customers.dateOfBirth),
        isNull(customers.deletedAt),
        ne(customers.consentStatus, "opted_out"),
      ),
    );

  const values: { customerId: string; reminderDate: string }[] = [];
  for (const row of rows) {
    if (!row.dateOfBirth) continue;
    const next = nextBirthday(row.dateOfBirth, today);
    if (next && next >= today && next <= until) {
      values.push({ customerId: row.id, reminderDate: next });
    }
  }

  if (values.length === 0) return { created: 0, windowDays: days };
  const inserted = await db
    .insert(birthdayReminders)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: birthdayReminders.id });
  return { created: inserted.length, windowDays: days };
}
