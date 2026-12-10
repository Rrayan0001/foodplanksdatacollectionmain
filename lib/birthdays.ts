import { and, asc, eq, gte, isNotNull, isNull, ne, sql } from "drizzle-orm";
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
  id: number;
  customerId: string;
  firstName: string | null;
  phoneMasked: string;
  reminderDate: string;
  daysAway: number;
}

export async function getPendingBirthdays(now: Date = new Date()): Promise<PendingBirthday[]> {
  const today = todayIst(now);
  const rows = await db
    .select({
      id: birthdayReminders.id,
      customerId: birthdayReminders.customerId,
      firstName: customers.firstName,
      phoneMasked: customers.phoneMasked,
      reminderDate: birthdayReminders.reminderDate,
    })
    .from(birthdayReminders)
    .innerJoin(customers, eq(customers.id, birthdayReminders.customerId))
    .where(
      and(
        isNull(birthdayReminders.notifiedAt),
        gte(birthdayReminders.reminderDate, today),
        isNull(customers.deletedAt),
        ne(customers.consentStatus, "opted_out"),
      ),
    )
    .orderBy(asc(birthdayReminders.reminderDate), asc(customers.firstName))
    .limit(200);

  return rows.map((r) => ({ ...r, daysAway: daysBetween(today, r.reminderDate) }));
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
